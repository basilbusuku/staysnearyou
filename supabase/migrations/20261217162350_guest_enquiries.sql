create table public.enquiries (
 id uuid primary key,
 listing_id integer not null references public.listings(id) on delete cascade,
 guest_name text not null check(length(guest_name) between 1 and 80 and guest_name !~ '[[:cntrl:]]'),
 phone text not null check(phone ~ '^[1-9][0-9]{7,14}$'),
 email text check(length(email)<=254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
 arrival date not null,
 departure date not null check(departure>arrival),
 guests integer not null check(guests between 1 and 32),
 message text not null,
 status text not null default 'pending' check(status in ('pending','confirmed','declined','cancelled')),
 created_at timestamptz not null default now()
);
create extension if not exists btree_gist with schema extensions;
alter table public.enquiries add constraint no_double_bookings exclude using gist
  (listing_id with =, daterange(arrival,departure,'[)') with &&) where (status='confirmed');
create index enquiries_listing on public.enquiries(listing_id, created_at desc);
create index enquiries_expiry on public.enquiries(departure);
alter table public.enquiries enable row level security;
revoke all on public.enquiries from public,anon,authenticated;
grant select,update(status) on public.enquiries to authenticated;
grant select on public.enquiries to service_role;
create policy host_enquiries on public.enquiries for all to authenticated
 using (listing_id in (select id from public.listings where owner=(select auth.uid())))
 with check (listing_id in (select id from public.listings where owner=(select auth.uid())));

create table public.owner_notifications (
 id uuid primary key default gen_random_uuid(),
 enquiry_id uuid not null references public.enquiries(id) on delete cascade,
 kind text not null check(kind in ('enquiry','reminder')),
 attempts integer not null default 0,
 next_attempt timestamptz not null default now(),
 created_at timestamptz not null default now(),
 accepted_at timestamptz,
 unique(enquiry_id,kind)
);
create index due_notifications on public.owner_notifications(next_attempt) where accepted_at is null;
alter table public.owner_notifications enable row level security;
revoke all on public.owner_notifications from public,anon,authenticated;
grant select,update on public.owner_notifications to service_role;
create policy notification_worker on public.owner_notifications for all to service_role using(true);

create function private.submit_enquiry(request_id uuid, property_id integer, contact_name text, whatsapp text,
 contact_email text, check_in date, check_out date, party integer, monthly boolean)
returns void language plpgsql security definer set search_path='' as $$
declare home public.listings%rowtype; today date:=(now() at time zone 'Africa/Nairobi')::date;
begin
 select * into home from public.listings where id=property_id and published for update;
 if not found then raise exception 'Stay unavailable'; end if;
 if exists(select 1 from public.enquiries where id=request_id and listing_id=property_id and phone=whatsapp) then return; end if;
 if check_in<today or check_out<=check_in or check_out>today+1460 or party>home.guests or
    monthly is null or (monthly and (home.monthly is null or check_out-check_in<28)) or (not monthly and home.rate is null)
    then raise exception 'Check the dates and number of guests'; end if;
 if exists(select from jsonb_array_elements(home.blocks) b where (b->>0)::date<check_out and (b->>1)::date>check_in)
   or exists(select from public.enquiries where listing_id=property_id and status='confirmed' and arrival<check_out and departure>check_in)
   then raise exception 'Dates unavailable'; end if;
 if (select count(*) from public.enquiries where listing_id=property_id and created_at>now()-interval '10 minutes')>=25
    or exists(select from public.enquiries where listing_id=property_id and phone=whatsapp and arrival=check_in and departure=check_out and created_at>now()-interval '2 minutes')
    then raise exception 'Please wait before sending another enquiry'; end if;
 insert into public.enquiries(id,listing_id,guest_name,phone,email,arrival,departure,guests,message)
 values(request_id,property_id,btrim(contact_name),whatsapp,nullif(btrim(contact_email),''),check_in,check_out,party,
 format('Hi %s, is your %s available from %s to %s for %s %s?',home.host,home.name,
   to_char(check_in,'FMDD Mon YYYY'),to_char(check_out,'FMDD Mon YYYY'),party,case when party=1 then 'guest' else 'guests' end));
end $$;
revoke all on function private.submit_enquiry from public;
grant execute on function private.submit_enquiry to anon,authenticated;
create function public.submit_enquiry(request_id uuid,property_id integer,contact_name text,whatsapp text,
 contact_email text,check_in date,check_out date,party integer,monthly boolean)
returns void language sql security invoker set search_path='' as $$
 select private.submit_enquiry($1,$2,$3,$4,$5,$6,$7,$8,$9)
$$;
revoke all on function public.submit_enquiry from public;
grant execute on function public.submit_enquiry to anon,authenticated;

create function private.notify_hosts() returns void language plpgsql security definer set search_path='' as $$
begin
 if exists(select from public.owner_notifications where accepted_at is null and next_attempt<=now()
    and created_at>now()-interval '12 hours' and attempts<8) then
   perform net.http_post(
    url:='https://kkyqysebxbsxavsjbuxd.supabase.co/functions/v1/notify-host',
    headers:=jsonb_build_object('Content-Type','application/json','x-schedule-token',(select token from public.calendar_scheduler)),
    body:='{}'::jsonb,timeout_milliseconds:=60000);
 end if;
end $$;
revoke all on function private.notify_hosts from public,anon,authenticated;

create function private.enquiry_event() returns trigger language plpgsql security definer set search_path='' as $$
declare home public.listings%rowtype;
begin
 if tg_op='UPDATE' then
   if old.status='confirmed' and new.status='cancelled' then return new; end if;
   if old.status<>'pending' or new.status not in ('confirmed','declined') then raise exception 'Request already decided'; end if;
   if new.status='declined' then return new; end if;
   select * into home from public.listings where id=new.listing_id for update;
   if not home.published or new.guests>home.guests or new.arrival<(now() at time zone 'Africa/Nairobi')::date
     or exists(select from jsonb_array_elements(home.blocks) b where (b->>0)::date<new.departure and (b->>1)::date>new.arrival)
     or exists(select from public.enquiries where listing_id=new.listing_id and id<>new.id and status='confirmed' and arrival<new.departure and departure>new.arrival)
     then raise exception 'Dates or stay no longer available'; end if;
 end if;
 insert into public.owner_notifications(enquiry_id,kind) values(new.id,case when tg_op='INSERT' then 'enquiry' else 'reminder' end);
 perform private.notify_hosts();
 return new;
end $$;
revoke all on function private.enquiry_event from public,anon,authenticated;
create trigger enquiry_event after insert or update of status on public.enquiries for each row execute function private.enquiry_event();
select cron.schedule('retry-owner-notifications','*/5 * * * *','select private.notify_hosts()');
select cron.schedule('expire-enquiry-contacts','23 2 * * *',$job$delete from public.enquiries where departure<current_date-90$job$);

create or replace function private.catalog() returns setof jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',id,'name',name,'kind',kind,'host',host,'phone',phone,
    'city',city,'area',area,'description',description,'rules',rules,'guests',guests,
    'bedrooms',bedrooms,'beds',beds,'baths',baths,'photos',photos,'amenities',amenities,
    'rate',rate,'monthly',monthly,'blocks',blocks || coalesce((select jsonb_agg(jsonb_build_array(e.arrival,e.departure))
      from public.enquiries e where e.listing_id=listings.id and e.status='confirmed' and e.departure>current_date),'[]'::jsonb),
    'stale',feed<>'' and (sync_error is not null or synced_at<now()-interval '1 hour'),
    'position',jsonb_build_array(round(lat*50)/50,round(lng*50)/50))
  from public.listings where published order by updated_at desc
$$;

