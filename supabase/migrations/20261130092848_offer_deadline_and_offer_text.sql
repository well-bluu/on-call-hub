-- OCH-243: refuse to accept an offer older than 1 hour.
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

    select required_workers, status, starts_at
    into v_required, v_status, v_starts_at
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
    -- The every-minute job then marks it expired and offers the next worker once.
    if v_offered_at < now() - interval '1 hour' then
        raise exception 'This offer has expired' using errcode = 'P0001';
    end if;

    if v_status <> 'open' then
        raise exception 'This shift is no longer open' using errcode = 'P0001';
    end if;

    if v_starts_at <= now() then
        raise exception 'This shift has already started' using errcode = 'P0001';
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

-- OCH-244: the offer notification no longer says "first to accept gets it".
-- Offers go out in priority order, one per open place, and last 1 hour.
create or replace function private.notify_shift_assignment_event()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
    v_shift_name text;
    v_owner_id uuid;
    v_worker_name text;
    v_when text;
    v_day text;
begin
    select s.shift_name,
           s.created_by,
           to_char(s.starts_at at time zone 'Asia/Manila', 'Dy FMDD Mon, FMHH12:MI AM')
             || '–' || to_char(s.ends_at at time zone 'Asia/Manila', 'FMHH12:MI AM'),
           to_char(s.starts_at at time zone 'Asia/Manila', 'Dy FMDD Mon')
    into v_shift_name, v_owner_id, v_when, v_day
    from public.shifts s
    where s.id = new.shift_id;

    select trim(concat(p.first_name, ' ', p.last_name))
    into v_worker_name
    from public.profiles p
    where p.id = new.worker_id;

    if tg_op = 'INSERT' and new.response_status = 'pending' then
        perform private.notify(
            new.worker_id, 'shift', 'shift_offer', 'New shift offer',
            concat('New offer: ', v_shift_name, ', ', v_when, '. Answer within 1 hour.'),
            new.shift_id, new.id
        );
    elsif tg_op = 'UPDATE' and old.response_status is distinct from new.response_status then
        if new.response_status = 'accepted' then
            perform private.notify(
                new.worker_id, 'shift', 'shift_confirmation', 'Shift confirmed',
                concat('You''re booked: ', v_shift_name, ', ', v_when, '.'),
                new.shift_id, new.id
            );
            perform private.notify(
                v_owner_id, 'shift', 'worker_accepted', 'Worker accepted a shift',
                concat(coalesce(v_worker_name, 'A worker'), ' accepted ', v_shift_name, ' (', v_day, ').'),
                new.shift_id, new.id
            );
        elsif new.response_status = 'declined' then
            perform private.notify(
                v_owner_id, 'shift', 'worker_declined', 'Worker declined a shift',
                concat(coalesce(v_worker_name, 'A worker'), ' declined ', v_shift_name, ' (', v_day, ').'),
                new.shift_id, new.id
            );
        elsif old.response_status = 'accepted' and new.response_status = 'cancelled' then
            if (select auth.uid()) = new.worker_id then
                perform private.notify(
                    new.worker_id, 'cancellation', 'cancellation_confirmed', 'Cancellation confirmed',
                    concat('Your cancellation for ', v_shift_name, ' (', v_day, ') was confirmed.'),
                    new.shift_id, new.id
                );
                perform private.notify(
                    v_owner_id, 'cancellation', 'cancellation_request', 'Worker cancelled a shift',
                    concat(coalesce(v_worker_name, 'A worker'), ' cancelled ', v_shift_name, ' (', v_day, ').'),
                    new.shift_id, new.id
                );
            end if;
        end if;
    end if;

    return new;
end;
$function$;
