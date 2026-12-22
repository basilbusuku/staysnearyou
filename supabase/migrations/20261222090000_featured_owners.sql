-- Only server-side billing code can access the ledger.
create table public.featured_orders (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete restrict,
  amount integer not null check (amount between 1 and 99999),
  sandbox boolean not null,
  state text not null default 'pending' check (state in ('pending','paid','failed')),
  created_at timestamptz not null default now(),
  checked_at timestamptz not null default now(),
  checkout text unique,
  merchant_request text unique,
  expires_at timestamptz,
  check ((state='paid')=(expires_at is not null)),
  check (state <> 'paid' or (checkout is not null and merchant_request is not null))
);
alter table public.featured_orders enable row level security;
revoke all on public.featured_orders from public,anon,authenticated;
grant select,insert,update on public.featured_orders to service_role;
create index featured_history on public.featured_orders(owner,sandbox,created_at desc);
create unique index one_pending on public.featured_orders(owner,sandbox) where state='pending';

create function private.guard_featured() returns trigger language plpgsql security definer set search_path='' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.owner::text,0));
  if not exists(select from private.members where id=new.owner and verified and not suspended)
     or not exists(select from public.listings where owner=new.owner and published)
     or exists(select from public.featured_orders where owner=new.owner and sandbox=new.sandbox
       and (expires_at>now() or created_at>now()-interval '2 minutes'))
     or (select count(*) from public.featured_orders where owner=new.owner and
       created_at>now()-interval '24 hours') >= 5
  then raise exception 'Checkout unavailable'; end if;
  return new;
end $$;
revoke all on function private.guard_featured() from public,anon,authenticated;
create trigger featured_check before insert on public.featured_orders
  for each row execute function private.guard_featured();

create or replace function private.catalog() returns setof jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',id,'name',name,
    'featuredUntil',(select max(o.expires_at) from public.featured_orders o
      join private.members m on m.id=o.owner where o.owner=listings.owner and m.verified
      and not m.suspended and not o.sandbox and o.state='paid' and o.expires_at>now()),'kind',kind,
    'verified',exists(select from private.members m where m.id=listings.owner and m.verified and not m.suspended),'host',host,
    'city',city,'area',area,'description',description,'rules',rules,'guests',guests,
    'bedrooms',bedrooms,'beds',beds,'baths',baths,'photos',photos,'amenities',amenities,
    'rate',rate,'monthly',monthly,'blocks',blocks || coalesce((select jsonb_agg(jsonb_build_array(e.arrival,e.departure))
      from public.enquiries e where e.listing_id=listings.id and e.status='confirmed' and e.departure>current_date),'[]'::jsonb),
    'stale',feed<>'' and (sync_error is not null or synced_at is null or synced_at<now()-interval '1 hour'),
    'position',jsonb_build_array(round(lat*50)/50,round(lng*50)/50))
  from public.listings where published order by updated_at desc
$$;
