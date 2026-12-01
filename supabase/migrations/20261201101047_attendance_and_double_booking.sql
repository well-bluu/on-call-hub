-- OCH-240: keep recorded attendance visible when a shift is cancelled after time-in.
create or replace function private.list_attendance(p_from date, p_to date)
returns table (
  assignment_id uuid,
  shift_id uuid,
  shift_name text,
  starts_at timestamptz,
  ends_at timestamptz,
  worker_id uuid,
  worker_name text,
  employee_number bigint,
  time_in timestamptz,
  time_out timestamptz,
  worked_minutes integer,
  attendance_status text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.authorize('attendance.view.all') then
    raise exception 'You are not allowed to view attendance' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 62 then
    raise exception 'Pick a date range of up to 2 months' using errcode = '22023';
  end if;

  return query
  select
    sa.id,
    s.id,
    s.shift_name,
    s.starts_at,
    s.ends_at,
    p.id,
    concat_ws(' ', p.first_name, p.last_name),
    p.employee_number,
    ar.time_in,
    ar.time_out,
    case when ar.time_out is not null
      then floor(extract(epoch from (ar.time_out - ar.time_in)) / 60)::integer
    end,
    case
      when ar.id is null and s.ends_at <= now() then 'no_show'
      when ar.id is null then 'upcoming'
      when ar.time_out is null and s.ends_at <= now() then 'missing_timeout'
      when ar.time_out is null then 'on_shift'
      when ar.is_late then 'late'
      else 'present'
    end
  from public.shift_assignments sa
  join public.shifts s on s.id = sa.shift_id
  join public.profiles p on p.id = sa.worker_id
  left join public.attendance_records ar on ar.assignment_id = sa.id
  where (sa.response_status = 'accepted' or ar.id is not null)
    and (s.status <> 'cancelled' or ar.id is not null)
    and (s.starts_at at time zone 'Asia/Manila')::date between p_from and p_to
  order by 4, 7;
end;
$$;

-- OCH-241: lock per worker before offering, and re-check overlaps after the lock.
create or replace function private.offer_next_eligible_worker(p_shift_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_required integer;
  v_accepted integer;
  v_active integer;
  v_worker_id uuid;
  v_tries integer := 0;
begin
  select status, required_workers
  into v_status, v_required
  from public.shifts
  where id = p_shift_id
  for update;

  if v_status is null then
    raise exception 'Shift not found' using errcode = 'P0002';
  end if;

  if v_status <> 'open' then
    return null;
  end if;

  select
    count(*) filter (where response_status = 'accepted'),
    count(*) filter (where response_status in ('pending', 'accepted'))
  into v_accepted, v_active
  from public.shift_assignments
  where shift_id = p_shift_id;

  if v_accepted >= v_required then
    update public.shifts
    set status = 'filled'
    where id = p_shift_id
      and status = 'open';
    return null;
  end if;

  if v_active >= v_required then
    return null;
  end if;

  loop
    v_worker_id := private.next_eligible_worker_for_shift(p_shift_id);
    exit when v_worker_id is null;

    -- Wait for any other transaction that is offering to, or booking, this worker.
    perform pg_advisory_xact_lock(hashtextextended(v_worker_id::text, 0));

    -- Re-check now that the other transaction has committed.
    exit when not private.shift_has_time_conflict(v_worker_id, p_shift_id);

    v_tries := v_tries + 1;
    if v_tries >= 20 then
      return null; -- give up for now; the every-minute job tries again
    end if;
  end loop;

  if v_worker_id is null then
    return null;
  end if;

  insert into public.shift_assignments (shift_id, worker_id)
  values (p_shift_id, v_worker_id)
  on conflict (shift_id, worker_id) do nothing;

  return v_worker_id;
end;
$$;

-- OCH-241: refuse to accept a shift that overlaps one the worker already accepted.
create or replace function private.accept_shift_offer(p_assignment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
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
  perform private.close_shift_if_filled(v_shift_id);
end;
$$;
