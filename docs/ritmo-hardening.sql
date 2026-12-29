-- Idempotent hardening upgrade for existing Ritmo databases:
-- 1) Caps active habits at 100 and push subscriptions at 10 per user.
-- 2) Fixes midnight rollover in ritmo_claim_push() for reminders between 23:45 and 23:59.

create or replace function ritmo_private.enforce_active_habit_limit() returns trigger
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

drop trigger if exists habits_active_limit on public.habits;
create trigger habits_active_limit
before insert or update of archived_at, user_id on public.habits
for each row execute function ritmo_private.enforce_active_habit_limit();

create or replace function ritmo_private.enforce_push_subscription_limit() returns trigger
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

drop trigger if exists push_subscriptions_limit on public.ritmo_push_subscriptions;
create trigger push_subscriptions_limit
before insert on public.ritmo_push_subscriptions
for each row execute function ritmo_private.enforce_push_subscription_limit();

create or replace function public.ritmo_claim_push() returns table (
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
