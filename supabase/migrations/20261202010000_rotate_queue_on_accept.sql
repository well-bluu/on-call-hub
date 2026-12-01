-- Accepting a shift moves the worker to the back of the priority queue.
-- If the owner cancels that shift before it starts, the worker gets the old place back.

alter table public.shift_assignments
    add column queue_position_before bigint,
    add column queue_position_after bigint;

create or replace function private.rotate_accepted_worker(p_assignment_id uuid, p_worker_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_old_position bigint;
    v_new_position bigint;
begin
    select queue_position
    into v_old_position
    from public.worker_priority_queue
    where worker_id = p_worker_id
    for update;

    if not found then
        return;
    end if;

    v_new_position := nextval('public.worker_priority_position_seq');

    update public.worker_priority_queue
    set queue_position = v_new_position
    where worker_id = p_worker_id;

    update public.shift_assignments
    set queue_position_before = v_old_position,
        queue_position_after = v_new_position
    where id = p_assignment_id;
end;
$$;

create or replace function private.restore_queue_places(p_shift_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_assignment record;
    v_current_position bigint;
begin
    -- A shift that has started counts as the worker's turn.
    if exists (select 1 from public.shifts where id = p_shift_id and starts_at <= now()) then
        return;
    end if;

    for v_assignment in
        select a.id, a.worker_id, a.queue_position_before as old_position, a.queue_position_after as new_position
        from public.shift_assignments a
        where a.shift_id = p_shift_id
          and a.response_status = 'accepted'
          and a.queue_position_before is not null
          and not exists (select 1 from public.attendance_records r where r.assignment_id = a.id)
        order by a.worker_id
    loop
        select queue_position
        into v_current_position
        from public.worker_priority_queue
        where worker_id = v_assignment.worker_id
        for update;

        if v_current_position = v_assignment.new_position then
            update public.worker_priority_queue
            set queue_position = v_assignment.old_position
            where worker_id = v_assignment.worker_id;
        else
            -- A later acceptance moved the worker again. It inherits the older place,
            -- so cancelling that later shift too returns the worker there.
            update public.shift_assignments
            set queue_position_before = v_assignment.old_position
            where worker_id = v_assignment.worker_id
              and response_status = 'accepted'
              and queue_position_before = v_assignment.new_position;
        end if;
    end loop;
end;
$$;

revoke all on function private.rotate_accepted_worker(uuid, uuid)
from public, anon, authenticated;
revoke all on function private.restore_queue_places(uuid)
from public, anon, authenticated;

CREATE OR REPLACE FUNCTION private.accept_shift_offer(p_assignment_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_shift_id uuid;
  v_worker_id uuid;
  v_required integer;
  v_status text;
  v_starts_at timestamptz;
  v_ends_at timestamptz;
  v_offered_at timestamptz;
  v_accepted integer;
begin
  if not private.authorize('shift.accept') then
    raise exception 'You are not allowed to accept shift offers' using errcode = '42501';
  end if;

  select a.shift_id, a.worker_id
  into v_shift_id, v_worker_id
  from public.shift_assignments a
  join public.shifts s on s.id = a.shift_id
  where a.id = p_assignment_id
    and a.worker_id = (select auth.uid())
  for update of s;

  if v_shift_id is null then
    raise exception 'This offer is not pending or is not yours' using errcode = 'P0002';
  end if;

  select required_workers, status, starts_at, ends_at
  into v_required, v_status, v_starts_at, v_ends_at
  from public.shifts
  where id = v_shift_id;

  select created_at
  into v_offered_at
  from public.shift_assignments
  where id = p_assignment_id
    and response_status = 'pending'
  for update;

  if not found then
    raise exception 'This offer is not pending or is not yours' using errcode = 'P0002';
  end if;

  -- OCH-243: an offer lasts 1 hour, even if the expiry job hasn't run yet.
  if v_offered_at < now() - interval '1 hour' then
    raise exception 'This offer has expired' using errcode = 'P0001';
  end if;

  if v_status <> 'open' then
    raise exception 'This shift is no longer open' using errcode = 'P0001';
  end if;

  if v_starts_at <= now() then
    raise exception 'This shift has already started' using errcode = 'P0001';
  end if;

  -- OCH-241: one booking at a time per worker, then check for an overlap.
  perform pg_advisory_xact_lock(hashtextextended(v_worker_id::text, 0));

  if exists (
    select 1
    from public.shift_assignments sa
    join public.shifts s on s.id = sa.shift_id
    where sa.worker_id = v_worker_id
      and sa.response_status = 'accepted'
      and s.status not in ('cancelled', 'completed')
      and s.id <> v_shift_id
      and s.starts_at < v_ends_at
      and s.ends_at > v_starts_at
  ) then
    raise exception 'You already have a shift at this time' using errcode = 'P0001';
  end if;

  select count(*) into v_accepted
  from public.shift_assignments
  where shift_id = v_shift_id
    and response_status = 'accepted';

  if v_accepted >= v_required then
    raise exception 'This shift is already filled' using errcode = 'P0001';
  end if;

  update public.shift_assignments
  set response_status = 'accepted',
      responded_at = now()
  where id = p_assignment_id;

  perform private.reset_worker_declines(v_worker_id);

  perform private.rotate_accepted_worker(p_assignment_id, v_worker_id);
  perform private.close_shift_if_filled(v_shift_id);
end;
$function$;

CREATE OR REPLACE FUNCTION private.cancel_shift(p_shift_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
    v_status text;
begin
    if not private.authorize('shift.cancel') then
        raise exception 'You are not allowed to cancel shifts' using errcode = '42501';
    end if;

    select status
    into v_status
    from public.shifts
    where id = p_shift_id
    for update;

    if v_status is null then
        raise exception 'Shift not found' using errcode = 'P0002';
    end if;

    if v_status in ('cancelled', 'completed') then
        raise exception 'This shift is already %', v_status using errcode = 'P0001';
    end if;

    -- Notify pending and accepted workers before cancelling their assignments.
    -- Runs while the assignments still read as accepted.
    perform private.restore_queue_places(p_shift_id);

    update public.shifts
    set status = 'cancelled'
    where id = p_shift_id;

    update public.shift_assignments
    set response_status = 'cancelled',
        responded_at = now()
    where shift_id = p_shift_id
      and response_status in ('pending', 'accepted');
end;
$function$;
