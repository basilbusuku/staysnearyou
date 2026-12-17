create schema if not exists private;
grant usage on schema private to anon, authenticated;

create table public.listings (
  id integer generated always as identity (start with 1000) primary key,
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  published boolean not null default false,
  name text not null default '' check(length(name)<=85),
  host text not null default '' check(length(host)<=50),
  phone text not null default '',
  kind text not null default 'Apartment' check(length(kind) between 1 and 32),
  city text not null default '' check(length(city)<=60),
  area text not null default '' check(length(area)<=60),
  lat double precision check(lat between -4.8 and 5.1),
  lng double precision check(lng between 33.8 and 42),
  description text not null default '' check(length(description)<=2000),
  rules text not null default '' check(length(rules)<=600),
  guests int not null default 2 check(guests between 1 and 32),
  bedrooms int not null default 1 check(bedrooms between 0 and 24),
  beds int not null default 1 check(beds between 1 and 32),
  baths int not null default 1 check(baths between 1 and 24),
  amenities text[] not null default '{}' check(cardinality(amenities)<=40),
  photos text[] not null default '{}' check(cardinality(photos)<=16),
  rate int check(rate between 1 and 10000000),
  monthly int check(monthly between 1 and 100000000),
  feed text not null default '' check(length(feed)<=2048),
  blocks jsonb not null default '[]',
  synced_at timestamptz,
  sync_error text,
  updated_at timestamptz not null default now(),
  constraint ready_for_guests check (not published or (
    length(trim(name))>=3 and trim(host)<>'' and phone ~ '^254[17][0-9]{8}$'
    and trim(city)<>'' and trim(area)<>'' and lat is not null and lng is not null
    and length(trim(description))>=15 and cardinality(photos)>=1
    and (rate is not null or monthly is not null)
    and (feed='' or synced_at is not null)
  ))
);
create index listings_owner_idx on public.listings(owner, updated_at desc);
create index listings_live_idx on public.listings(city) where published;
alter table public.listings enable row level security;
revoke all on public.listings from anon, authenticated;
grant select, delete on public.listings to authenticated;
grant insert(name), update(name,host,phone,kind,city,area,lat,lng,description,rules,guests,bedrooms,beds,baths,amenities,photos,rate,monthly,feed,published) on public.listings to authenticated;
grant select,update on public.listings to service_role;
create policy own_listings on public.listings for all to authenticated
  using(owner=(select auth.uid())) with check(owner=(select auth.uid()));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('stay-photos','stay-photos',false,5242880,array['image/jpeg']);

create function private.check_listing() returns trigger language plpgsql security definer set search_path='' as $$
begin
  new.updated_at := now();
  if new.feed is distinct from old.feed then
    new.synced_at := null;
    new.sync_error := null;
    if new.feed='' then new.blocks := '[]'; end if;
  end if;
  if new.photos is distinct from old.photos or (new.published and not old.published) then
    if exists (select 1 from unnest(new.photos) p where p is null or
      p not like new.id::text || '/%' or not exists (
        select 1 from storage.objects o where o.bucket_id='stay-photos' and o.name=p and o.owner_id=new.owner::text
      )) then raise exception 'Photo does not belong to this listing'; end if;
  end if;
  return new;
end $$;
revoke all on function private.check_listing() from public;
create trigger check_listing before update on public.listings for each row execute function private.check_listing();

create function private.can_read_photo(path text) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.listings where published and path=any(photos))
$$;
revoke all on function private.can_read_photo(text) from public;
grant execute on function private.can_read_photo(text) to anon,authenticated;
create policy visible_images on storage.objects for select to anon,authenticated
  using (bucket_id='stay-photos' and (owner_id=(select auth.uid())::text or private.can_read_photo(name)));
create policy upload_images on storage.objects for insert to authenticated
  with check(bucket_id='stay-photos' and name ~ '^[0-9]+/[0-9a-f-]+\.jpg$'
    and exists(select 1 from public.listings l where l.owner=(select auth.uid()) and l.id::text=split_part(name,'/',1)));
create policy remove_unused_images on storage.objects for delete to authenticated
  using(bucket_id='stay-photos' and owner_id=(select auth.uid())::text
    and not exists(select 1 from public.listings l where storage.objects.name=any(l.photos)));

-- Only the guest allowlist leaves this boundary. Round to about 2 km.
create function private.catalog() returns setof jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',id,'name',name,'kind',kind,'host',host,'phone',phone,
    'city',city,'area',area,'description',description,'rules',rules,'guests',guests,
    'bedrooms',bedrooms,'beds',beds,'baths',baths,'photos',photos,'amenities',amenities,
    'rate',rate,'monthly',monthly,'blocks',blocks,
    'stale',feed<>'' and (sync_error is not null or synced_at<now()-interval '1 hour'),
    'position',jsonb_build_array(round(lat*50)/50,round(lng*50)/50))
  from public.listings where published order by updated_at desc
$$;
revoke all on function private.catalog() from public;
grant execute on function private.catalog() to anon,authenticated;
create function public.catalog() returns setof jsonb language sql stable security invoker set search_path='' as $$
  select * from private.catalog()
$$;
revoke all on function public.catalog() from public;
grant execute on function public.catalog() to anon,authenticated;
