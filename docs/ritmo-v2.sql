-- Additive upgrade. Existing registrations remain completed binary records.
create schema if not exists ritmo_private;
revoke all on schema ritmo_private from public, anon;
grant usage on schema ritmo_private to authenticated;

create function ritmo_private.valid_timezone(zone text) returns boolean
language plpgsql stable set search_path = '' as $$
begin
  perform pg_catalog.timezone(zone, now());
  return true;
exception when invalid_parameter_value then
  return false;
end;
$$;
revoke all on function ritmo_private.valid_timezone(text) from public, anon;
grant execute on function ritmo_private.valid_timezone(text) to authenticated, service_role;

alter table public.habits
  add column goal_amount numeric(12,3),
  add column goal_unit text,
  add column remind_at time without time zone,
  add column remind_timezone text not null default 'America/Recife',
  add constraint habits_goal_pair check (
    (goal_amount is null and goal_unit is null) or
    (goal_amount is not null and goal_amount between 0.001 and 1000000 and goal_unit is not null and char_length(btrim(goal_unit)) between 1 and 24)
  ),
  add constraint habits_reminder_timezone check (ritmo_private.valid_timezone(remind_timezone));
alter table public.habit_checkins
  add column amount numeric(12,3) not null default 1 check (amount between 0.001 and 1000000),
  add column target_amount numeric(12,3) not null default 1 check (target_amount between 0.001 and 1000000),
  add column unit text check (unit is null or char_length(btrim(unit)) between 1 and 24);

create function ritmo_private.data_access() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt()) ->> 'aal' = 'aal2', false)
    or not exists (
      select 1 from auth.mfa_factors f
      where f.user_id = (select auth.uid()) and f.status = 'verified'
    );
$$;
revoke all on function ritmo_private.data_access() from public, anon;
grant execute on function ritmo_private.data_access() to authenticated;

create policy habits_mfa on public.habits as restrictive for all to authenticated
using ((select ritmo_private.data_access())) with check ((select ritmo_private.data_access()));
create policy checkins_mfa on public.habit_checkins as restrictive for all to authenticated
using ((select ritmo_private.data_access())) with check ((select ritmo_private.data_access()));
create policy checkins_owner_update on public.habit_checkins for update to authenticated
using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant update (amount) on public.habit_checkins to authenticated;

create function public.ritmo_requires_mfa() returns boolean
language sql stable security invoker set search_path = '' as $$
  select not ritmo_private.data_access();
$$;
revoke all on function public.ritmo_requires_mfa() from public, anon;
grant execute on function public.ritmo_requires_mfa() to authenticated;

-- An absolute quantity makes retries safe. The first record captures that day's target and unit.
create function public.ritmo_record_progress(p_habit_id uuid, p_day date, p_amount numeric) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  habit public.habits%rowtype;
  owner_id uuid := (select auth.uid());
  previous record;
begin
  if owner_id is null or not ritmo_private.data_access() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_day is null or p_day > (now() at time zone 'Pacific/Kiritimati')::date
     or p_amount is null or p_amount < 0 or p_amount > 1000000 or p_amount <> round(p_amount, 3) then
    raise exception 'Invalid progress' using errcode = '22023';
  end if;
  select * into habit from public.habits where id = p_habit_id and user_id = owner_id;
  if not found then
    raise exception 'Habit unavailable' using errcode = 'P0002';
  end if;
  if p_amount = 0 then
    delete from public.habit_checkins where habit_id = p_habit_id and completed_on = p_day and user_id = owner_id;
    return;
  end if;
  select target_amount, unit into previous from public.habit_checkins
    where habit_id = p_habit_id and completed_on = p_day and user_id = owner_id;
  if not found and (
      p_day < habit.start_date
      or (habit.archived_at is not null and p_day > habit.archived_at)
      or (extract(isodow from p_day)::integer - 1) <> all(habit.weekdays)
  ) then
    raise exception 'Day not scheduled' using errcode = '22023';
  end if;
  insert into public.habit_checkins(habit_id, user_id, completed_on, amount, target_amount, unit)
  values (p_habit_id, owner_id, p_day, p_amount,
    coalesce(previous.target_amount, habit.goal_amount, 1),
    case when previous.target_amount is not null then previous.unit else habit.goal_unit end)
  on conflict (habit_id, completed_on) do update set amount = excluded.amount;
end;
$$;
revoke all on function public.ritmo_record_progress(uuid,date,numeric) from public, anon;
grant execute on function public.ritmo_record_progress(uuid,date,numeric) to authenticated;

create table public.ritmo_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null check (char_length(endpoint) between 20 and 2048 and endpoint like 'https://%'),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth_key text not null check (auth_key ~ '^[A-Za-z0-9_-]{22}$'),
  created_at timestamptz not null default now(),
  unique (user_id, endpoint)
);
alter table public.ritmo_push_subscriptions enable row level security;
revoke all on public.ritmo_push_subscriptions from public, anon;
grant select, insert, update, delete on public.ritmo_push_subscriptions to authenticated, service_role;
create policy subscriptions_owner on public.ritmo_push_subscriptions for all to authenticated
using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy subscriptions_mfa on public.ritmo_push_subscriptions as restrictive for all to authenticated
using ((select ritmo_private.data_access())) with check ((select ritmo_private.data_access()));

create function ritmo_private.enforce_active_habit_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.archived_at is not null then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.archived_at is null and old.user_id = new.user_id then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtext('ritmo_habits:' || new.user_id::text));
  if (select count(*) from public.habits where user_id = new.user_id and archived_at is null) >= 100 then
    raise exception 'Active habit limit reached' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function ritmo_private.enforce_active_habit_limit() from public, anon, authenticated;
create trigger habits_active_limit
before insert or update of archived_at, user_id on public.habits
for each row execute function ritmo_private.enforce_active_habit_limit();

create function ritmo_private.enforce_push_subscription_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('ritmo_push:' || new.user_id::text));
  if (select count(*) from public.ritmo_push_subscriptions where user_id = new.user_id) >= 10 then
    raise exception 'Push subscription limit reached' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function ritmo_private.enforce_push_subscription_limit() from public, anon, authenticated;
create trigger push_subscriptions_limit
before insert on public.ritmo_push_subscriptions
for each row execute function ritmo_private.enforce_push_subscription_limit();

create index habits_reminder_active_idx on public.habits(user_id)
where remind_at is not null and archived_at is null;

create table ritmo_private.push_deliveries (
  id bigint generated always as identity primary key,
  habit_id uuid not null references public.habits(id) on delete cascade,
  subscription_id uuid not null references public.ritmo_push_subscriptions(id) on delete cascade,
  due_date date not null,
  state text not null default 'pending' check (state in ('pending','sent','failed')),
  attempts integer not null default 0,
  next_attempt timestamptz not null default now(),
  unique (habit_id, subscription_id, due_date)
);
create index push_deliveries_subscription_idx on ritmo_private.push_deliveries(subscription_id);
create index push_deliveries_due_idx on ritmo_private.push_deliveries(due_date);
alter table ritmo_private.push_deliveries enable row level security;
revoke all on ritmo_private.push_deliveries from public, anon, authenticated;

create function public.ritmo_push_config() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(name, decrypted_secret), '{}'::jsonb)
  from vault.decrypted_secrets
  where name in ('ritmo_push_private', 'ritmo_push_public', 'ritmo_push_cron_token');
$$;
revoke all on function public.ritmo_push_config() from public, anon, authenticated;
grant execute on function public.ritmo_push_config() to service_role;

create function public.ritmo_claim_push() returns table (
  id bigint, habit_id uuid, subscription_id uuid, due_date date, attempts integer,
  endpoint text, p256dh text, auth_key text
)
language plpgsql security definer set search_path = '' as $$
begin
  delete from ritmo_private.push_deliveries d where d.due_date < current_date - 7;
  insert into ritmo_private.push_deliveries(habit_id, subscription_id, due_date)
  select h.id, s.id, clock.due_date
  from public.habits h
  join public.ritmo_push_subscriptions s on s.user_id = h.user_id
  cross join lateral (
    select
      local_time,
      case when h.remind_at > local_time::time then local_time::date - 1 else local_time::date end as due_date
    from (select now() at time zone h.remind_timezone as local_time) t
  ) clock
  where h.archived_at is null and h.remind_at is not null
    and h.start_date <= clock.due_date
    and (extract(isodow from clock.due_date)::integer - 1) = any(h.weekdays)
    and clock.due_date + h.remind_at between clock.local_time - interval '15 minutes' and clock.local_time
    and not exists (
      select 1 from public.habit_checkins c
      where c.habit_id = h.id and c.completed_on = clock.due_date and c.amount >= c.target_amount
    )
  on conflict on constraint push_deliveries_habit_id_subscription_id_due_date_key do nothing;

  return query
  with ready as (
    select d.id
    from ritmo_private.push_deliveries d
    join public.habits h on h.id = d.habit_id
    where d.state = 'pending' and d.attempts < 3 and d.next_attempt <= now()
      and h.archived_at is null and h.remind_at is not null
      and d.due_date + h.remind_at between
        (now() at time zone h.remind_timezone) - interval '15 minutes' and (now() at time zone h.remind_timezone)
      and (extract(isodow from d.due_date)::integer - 1) = any(h.weekdays)
      and not exists (
        select 1 from public.habit_checkins c
        where c.habit_id = d.habit_id and c.completed_on = d.due_date and c.amount >= c.target_amount
      )
    order by d.next_attempt, d.id
    limit 40
    for update of d skip locked
  ), claimed as (
    update ritmo_private.push_deliveries d
    set attempts = d.attempts + 1, next_attempt = now() + interval '2 minutes'
    from ready where d.id = ready.id
    returning d.*
  )
  select d.id, d.habit_id, d.subscription_id, d.due_date, d.attempts, s.endpoint, s.p256dh, s.auth_key
  from claimed d join public.ritmo_push_subscriptions s on s.id = d.subscription_id;
end;
$$;
revoke all on function public.ritmo_claim_push() from public, anon, authenticated;
grant execute on function public.ritmo_claim_push() to service_role;

create function public.ritmo_finish_push(p_id bigint, p_attempt integer, p_outcome text) returns void
language sql security definer set search_path = '' as $$
  update ritmo_private.push_deliveries d
  set state = case when p_outcome = 'sent' then 'sent' when p_outcome = 'failed' or d.attempts >= 3 then 'failed' else 'pending' end
  where d.id = p_id and d.attempts = p_attempt and d.state = 'pending'
    and p_outcome in ('sent','failed','retry');
$$;
revoke all on function public.ritmo_finish_push(bigint,integer,text) from public, anon, authenticated;
grant execute on function public.ritmo_finish_push(bigint,integer,text) to service_role;

create extension if not exists pg_cron;
create extension if not exists pg_net;
