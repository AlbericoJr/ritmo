-- Private reminder health. The monitor records identifiers and outcomes only.
create table ritmo_private.reminder_requests (
  request_id bigint primary key,
  queued_at timestamptz not null default clock_timestamp()
);
create index reminder_requests_queued_idx on ritmo_private.reminder_requests(queued_at);

create table ritmo_private.reminder_health (
  singleton boolean primary key default true check (singleton),
  checked_at timestamptz not null,
  healthy boolean not null,
  last_success_at timestamptz
);

alter table ritmo_private.reminder_requests enable row level security;
alter table ritmo_private.reminder_health enable row level security;
revoke all on ritmo_private.reminder_requests, ritmo_private.reminder_health from public, anon, authenticated;

create function ritmo_private.dispatch_reminders() returns void
language plpgsql security invoker set search_path = '' as $$
declare
  token text;
  reminders_url text;
  request_id bigint;
begin
  select decrypted_secret into token from vault.decrypted_secrets where name = 'ritmo_push_cron_token';
  if token is null then raise exception 'Ritmo reminder token unavailable'; end if;

  select decrypted_secret into reminders_url from vault.decrypted_secrets where name = 'ritmo_reminders_url';
  if reminders_url is null or reminders_url not like 'https://%/functions/v1/ritmo-reminders' then
    raise exception 'Ritmo reminders URL unavailable';
  end if;

  request_id := net.http_post(
    url := reminders_url,
    headers := jsonb_build_object('Authorization', 'Bearer ' || token, 'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
  insert into ritmo_private.reminder_requests(request_id) values (request_id);
end;
$$;

create function ritmo_private.check_reminders() returns void
language plpgsql security invoker set search_path = '' as $$
declare
  checked_at timestamptz := clock_timestamp();
  last_success timestamptz;
  was_healthy boolean;
  healthy boolean;
begin
  select max(r.created) into last_success
  from ritmo_private.reminder_requests q
  join net._http_response r on r.id = q.request_id
  where q.queued_at >= checked_at - interval '15 minutes'
    and r.status_code = 200
    and case when pg_catalog.pg_input_is_valid(r.content, 'jsonb')
      then r.content::jsonb ->> 'acknowledgement_errors' = '0'
      else false end;

  select h.healthy, greatest(last_success, h.last_success_at)
    into was_healthy, last_success
    from ritmo_private.reminder_health h where h.singleton for update;
  healthy := coalesce(last_success >= checked_at - interval '5 minutes', false);

  insert into ritmo_private.reminder_health as h(checked_at, healthy, last_success_at)
    values (checked_at, healthy, last_success)
    on conflict (singleton) do update set checked_at = excluded.checked_at,
      healthy = excluded.healthy, last_success_at = excluded.last_success_at;

  if not healthy and was_healthy is distinct from false then
    raise warning 'ritmo_reminders_unhealthy: no successful response in the last 5 minutes';
  elsif healthy and was_healthy = false then
    raise log 'ritmo_reminders_recovered';
  end if;

  delete from ritmo_private.reminder_requests where queued_at < checked_at - interval '1 day';
end;
$$;

revoke all on function ritmo_private.dispatch_reminders(), ritmo_private.check_reminders() from public, anon, authenticated;

-- Establish a row before the first check so it can preserve the last success time.
insert into ritmo_private.reminder_health (checked_at, healthy) values (clock_timestamp(), true);

do $$
declare
  dispatcher bigint;
begin
  select jobid into dispatcher from cron.job where jobname = 'ritmo-habit-reminders';
  if dispatcher is null then raise exception 'Ritmo reminder schedule unavailable'; end if;
  perform cron.alter_job(dispatcher, command := 'select ritmo_private.dispatch_reminders()');
  perform cron.schedule('ritmo-habit-reminders-health', '*/5 * * * *', 'select ritmo_private.check_reminders()');
end;
$$;
