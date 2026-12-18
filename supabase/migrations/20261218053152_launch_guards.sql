-- Keep confirmed guest directions stable through departure, even on paused listings.
create function private.protect_booked_stay() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' and (new.lat,new.lng) is not distinct from (old.lat,old.lng) then
    return new;
  end if;
  if exists(select from public.enquiries e where e.listing_id=old.id
      and e.departure >= (now() at time zone 'Africa/Nairobi')::date
      and (e.status='confirmed' or (tg_op='DELETE' and e.status='pending'))) then
    raise exception 'Resolve active requests and bookings before deleting this stay or moving its pin.';
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
revoke all on function private.protect_booked_stay() from public,anon,authenticated;
create trigger booked_stay before delete or update of lat,lng on public.listings
  for each row execute function private.protect_booked_stay();

-- A suspended owner cannot use an invisible listing to classify its images as unused.
alter policy remove_unused_images on storage.objects
  using(bucket_id='stay-photos' and (select private.enabled()) and owner_id=(select auth.uid())::text
    and not exists(select 1 from public.listings l where storage.objects.name=any(l.photos)));
alter policy visible_images on storage.objects
  using(bucket_id='stay-photos' and ((owner_id=(select auth.uid())::text and (select private.enabled()))
    or private.can_read_photo(name)));

-- Only the notification worker needs the host's number for delivery.
create or replace function private.catalog() returns setof jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',id,'name',name,'kind',kind,
    'verified',exists(select from private.members m where m.id=listings.owner and m.verified and not m.suspended),'host',host,
    'city',city,'area',area,'description',description,'rules',rules,'guests',guests,
    'bedrooms',bedrooms,'beds',beds,'baths',baths,'photos',photos,'amenities',amenities,
    'rate',rate,'monthly',monthly,'blocks',blocks || coalesce((select jsonb_agg(jsonb_build_array(e.arrival,e.departure))
      from public.enquiries e where e.listing_id=listings.id and e.status='confirmed' and e.departure>current_date),'[]'::jsonb),
    'stale',feed<>'' and (sync_error is not null or synced_at is null or synced_at<now()-interval '1 hour'),
    'position',jsonb_build_array(round(lat*50)/50,round(lng*50)/50))
  from public.listings where published order by updated_at desc
$$;
