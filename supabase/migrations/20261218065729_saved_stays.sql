create table public.saved_stays (
  user_id uuid not null references auth.users(id) on delete cascade,
  listing_id integer not null references public.listings(id) on delete cascade,
  saved_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);
create index saved_stays_listing_idx on public.saved_stays(listing_id);
alter table public.saved_stays enable row level security;
revoke all on public.saved_stays from public, anon, authenticated;
grant select, delete, insert(user_id,listing_id) on public.saved_stays to authenticated;

-- Listing RLS only allows direct reads by hosts. Expose just the public flag.
create function private.can_save_stay(property_id integer) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select from public.listings where id = property_id and published)
$$;
revoke all on function private.can_save_stay(integer) from public, anon, authenticated;
grant execute on function private.can_save_stay(integer) to authenticated;
create policy read_saved on public.saved_stays for select to authenticated
  using (user_id = (select auth.uid()));
create policy add_saved on public.saved_stays for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.enabled())
              and private.can_save_stay(listing_id));
create policy remove_saved on public.saved_stays for delete to authenticated
  using (user_id = (select auth.uid()));
