create extension if not exists pg_net with schema extensions;

-- The function reads just these two profile columns with the service role.
grant select (id, account_status) on public.profiles to service_role;

create function private.enqueue_shift_offer_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    project_url text;
    webhook_secret text;
begin
    select decrypted_secret into project_url from vault.decrypted_secrets where name = 'project_url';
    select decrypted_secret into webhook_secret from vault.decrypted_secrets where name = 'WEBHOOK_SECRET';
    if nullif(project_url, '') is null or nullif(webhook_secret, '') is null then
        raise warning 'Shift offer email skipped: missing Vault configuration';
        return new;
    end if;

    perform net.http_post(
        url := rtrim(project_url, '/') || '/functions/v1/send-offer-email',
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', webhook_secret),
        body := jsonb_build_object('record', to_jsonb(new)),
        timeout_milliseconds := 55000
    );
    return new;
exception when others then
    -- Email is best effort. Keep the notification and its originating offer.
    raise warning 'Could not queue email for notification % (SQLSTATE %)', new.id, sqlstate;
    return new;
end;
$$;

revoke all on function private.enqueue_shift_offer_email() from public, anon, authenticated;

create trigger enqueue_shift_offer_email
after insert on public.notifications
for each row when (new.kind = 'shift_offer')
execute function private.enqueue_shift_offer_email();
