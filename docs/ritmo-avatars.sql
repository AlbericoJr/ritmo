-- A single optional profile thumbnail or preset per account.
create table public.ritmo_profile_avatars (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preset text check (preset in ('leaf', 'sun', 'moon', 'heart', 'book', 'sparkles')),
  photo text check (
    photo is null or (
      octet_length(photo) between 8 and 87384
      and octet_length(photo) % 4 = 0
      and photo ~ '^/9j/[A-Za-z0-9+/]+={0,2}$'
    )
  ),
  constraint ritmo_avatar_one_kind check ((preset is null) <> (photo is null))
);

alter table public.ritmo_profile_avatars enable row level security;
revoke all on public.ritmo_profile_avatars from public, anon, authenticated;
grant select, insert, update, delete on public.ritmo_profile_avatars to authenticated;

create policy ritmo_avatar_owner on public.ritmo_profile_avatars
for all to authenticated
using ((select auth.uid()) = user_id and (select ritmo_private.data_access()))
with check ((select auth.uid()) = user_id and (select ritmo_private.data_access()));
