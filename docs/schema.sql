create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  description text not null default '' check (char_length(description) <= 200),
  category text not null default 'Pessoal' check (category in ('Saúde','Aprendizado','Bem-estar','Produtividade','Pessoal')),
  icon text not null default 'sparkles' check (icon in ('droplet','book','dumbbell','code','moon','brain','footprints','heart','leaf','coffee','sun','sparkles','pencil','music','bike','apple')),
  color text not null default 'green' check (color in ('green','blue','orange','purple','pink','teal')),
  weekdays integer[] not null default '{0,1,2,3,4,5,6}' check (cardinality(weekdays) between 1 and 7 and weekdays <@ array[0,1,2,3,4,5,6]),
  start_date date not null default current_date,
  archived_at date,
  created_at timestamptz not null default now(),
  unique(id,user_id)
);
create table public.habit_checkins (
  habit_id uuid not null,
  user_id uuid not null default auth.uid(),
  completed_on date not null check (completed_on <= (now() at time zone 'Pacific/Kiritimati')::date),
  created_at timestamptz not null default now(),
  primary key(habit_id,completed_on),
  foreign key(habit_id,user_id) references public.habits(id,user_id) on delete cascade
);
create index habits_user_created_idx on public.habits(user_id,created_at);
create index habit_checkins_user_date_idx on public.habit_checkins(user_id,completed_on);
alter table public.habits enable row level security;
alter table public.habit_checkins enable row level security;
revoke all on public.habits, public.habit_checkins from anon;
grant select,insert,update,delete on public.habits to authenticated;
grant select,insert,delete on public.habit_checkins to authenticated;
create policy "habit_owner_select" on public.habits for select to authenticated using ((select auth.uid()) = user_id);
create policy "habit_owner_insert" on public.habits for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "habit_owner_update" on public.habits for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "habit_owner_delete" on public.habits for delete to authenticated using ((select auth.uid()) = user_id);
create policy "checkin_owner_select" on public.habit_checkins for select to authenticated using ((select auth.uid()) = user_id);
create policy "checkin_owner_insert" on public.habit_checkins for insert to authenticated with check (
  (select auth.uid()) = user_id and exists (
    select 1 from public.habits h where h.id = habit_id and h.user_id = (select auth.uid()) and h.start_date <= completed_on
  )
);
create policy "checkin_owner_delete" on public.habit_checkins for delete to authenticated using ((select auth.uid()) = user_id);

create index habit_checkins_habit_owner_idx on public.habit_checkins(habit_id,user_id);
