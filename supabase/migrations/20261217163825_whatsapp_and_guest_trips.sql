-- Only a signed inbound WhatsApp message may activate a recipient.
create table public.host_whatsapp (
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  phone text not null check(phone ~ '^254[17][0-9]{8}$'),
  challenge uuid unique default gen_random_uuid(),
  expires_at timestamptz not null default now()+interval '15 minutes',
  verified_at timestamptz,
  primary key(owner,phone),
  check ((challenge is null)=(verified_at is not null))
);
alter table public.host_whatsapp enable row level security;
revoke all on public.host_whatsapp from public,anon,authenticated;
grant select,insert(phone),delete on public.host_whatsapp to authenticated;
grant select,update,delete on public.host_whatsapp to service_role;
create policy manage_my_whatsapp on public.host_whatsapp for all to authenticated
 using(owner=(select auth.uid()))
 with check(owner=(select auth.uid()) and exists(select 1 from public.listings l
   where l.owner=(select auth.uid()) and l.phone=host_whatsapp.phone));

alter table public.owner_notifications
 drop constraint owner_notifications_enquiry_id_kind_key,
 add column channel text not null default 'email' check(channel in ('email','whatsapp')),
 add column recipient text,
 add column provider_id text unique,
 add column delivery text,
 add unique(enquiry_id,kind,channel);

create function private.queue_whatsapp() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.owner_notifications(enquiry_id,kind,channel,recipient)
 select new.enquiry_id,new.kind,'whatsapp',w.phone
 from public.enquiries e join public.listings l on l.id=e.listing_id
 join public.host_whatsapp w on w.owner=l.owner and w.phone=l.phone
 where e.id=new.enquiry_id and w.verified_at is not null;
 return new;
end $$;
revoke all on function private.queue_whatsapp from public,anon,authenticated;
create trigger whatsapp_copy after insert on public.owner_notifications for each row
 when(new.channel='email') execute function private.queue_whatsapp();

-- Bind only new requests to the signed-in caller, never match on guest-supplied contact data.
alter table public.enquiries add column guest_id uuid references auth.users(id) on delete set null;
alter table public.enquiries alter column guest_id set default auth.uid();
create index enquiries_guest on public.enquiries(guest_id, created_at desc) where guest_id is not null;

create function private.guest_trips() returns setof jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',e.id,'listing',e.listing_id,'name',l.name,'city',l.city,
 'arrival',e.arrival,'departure',e.departure,'guests',e.guests,'status',e.status,
 'pin',case when e.status='confirmed' and e.departure>=(now() at time zone 'Africa/Nairobi')::date then jsonb_build_array(l.lat,l.lng) end)
 from public.enquiries e join public.listings l on l.id=e.listing_id
 where e.guest_id=(select auth.uid()) order by e.created_at desc
$$;
create function public.guest_trips() returns setof jsonb language sql stable security invoker set search_path='' as $$
 select * from private.guest_trips()
$$;
revoke all on function private.guest_trips, public.guest_trips from public,anon;
grant execute on function private.guest_trips, public.guest_trips to authenticated;

