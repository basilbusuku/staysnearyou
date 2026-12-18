-- Staff membership is provisioned out of band. No browser can grant it.
create table private.staff (id uuid primary key references auth.users on delete cascade);
create table private.members (
  id uuid primary key references auth.users on delete cascade,
  verified boolean not null default false,
  suspended boolean not null default false
);
create table private.moderation_log (
  id bigint generated always as identity primary key, actor uuid not null,
  action text not null, subject text not null, reason text, recorded_at timestamptz not null default now()
);
revoke all on private.staff,private.members,private.moderation_log from public,anon,authenticated;
alter table private.staff enable row level security;
alter table private.members enable row level security;
alter table private.moderation_log enable row level security;

create function private.is_staff() returns boolean language sql stable security definer set search_path='' as $$
  select exists(select from private.staff s join auth.users u on u.id=s.id
    where s.id=auth.uid() and u.email_confirmed_at is not null and u.deleted_at is null)
$$;
create function private.enabled() returns boolean language sql stable security definer set search_path='' as $$
  select not exists(select from private.members where id=auth.uid() and suspended)
$$;
revoke all on function private.is_staff(),private.enabled() from public,anon,authenticated;
grant execute on function private.is_staff(),private.enabled() to authenticated;
grant execute on function private.enabled() to anon;
create function public.account_access() returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object('admin',private.is_staff(),'active',private.enabled())
$$;
revoke all on function public.account_access() from public,anon;
grant execute on function public.account_access() to authenticated;

alter table public.listings add column review text not null default 'draft',
  add column review_note text not null default '';
update public.listings set published=false,review='pending' where published;
alter table public.listings add constraint moderation_required check (
  review in ('draft','pending','approved','rejected') and published=(review='approved')
);
create index listing_review on public.listings(review,updated_at desc);
create index enquiry_recent on public.enquiries(created_at desc);
create policy active_listing on public.listings as restrictive for all to authenticated
  using ((select private.enabled())) with check ((select private.enabled()));
create policy active_whatsapp on public.host_whatsapp as restrictive for all to authenticated
  using ((select private.enabled())) with check ((select private.enabled()));
create function private.review_photo(path text) returns boolean language sql stable security definer set search_path='' as $$
  select private.is_staff() and exists(select from public.listings where review<>'draft' and path=any(photos))
$$;
revoke all on function private.review_photo(text) from public,anon;
grant execute on function private.review_photo(text) to authenticated;
create policy review_photos on storage.objects for select to authenticated
  using(bucket_id='stay-photos' and private.review_photo(name));

-- Publication cannot be set independently of protected review fields.
-- Calendar imports only change operational fields.
create function private.recheck_listing() returns trigger language plpgsql set search_path='' as $$
begin
  if (new.name,new.host,new.phone,new.kind,new.city,new.area,new.lat,new.lng,new.description,new.rules,new.guests,
    new.bedrooms,new.beds,new.baths,new.amenities,new.photos,new.rate,new.monthly,new.feed)
    is distinct from
    (old.name,old.host,old.phone,old.kind,old.city,old.area,old.lat,old.lng,old.description,old.rules,old.guests,
    old.bedrooms,old.beds,old.baths,old.amenities,old.photos,old.rate,old.monthly,old.feed)
    or (old.published and not new.published and new.review='approved') then
    new.published=false;
    new.review='draft';
  end if;
  return new;
end $$;
revoke all on function private.recheck_listing() from public,anon,authenticated;
create trigger moderation before update on public.listings for each row execute function private.recheck_listing();

create function private.submit_listing(property_id integer) returns void language plpgsql security definer set search_path='' as $$
begin
  if not private.enabled() then raise exception 'Account suspended'; end if;
  update public.listings set review='pending', review_note=''
  where id=property_id and owner=auth.uid() and review in ('draft','rejected')
    and length(trim(name))>=3 and trim(host)<>'' and phone ~ '^254[17][0-9]{8}$'
    and trim(city)<>'' and trim(area)<>'' and lat is not null and lng is not null
    and length(trim(description))>=15 and cardinality(photos)>=1
    and (rate is not null or monthly is not null) and (feed='' or (synced_at is not null and sync_error is null));
  if not found then raise exception 'Check listing details and refresh before submitting.'; end if;
end $$;
create function public.submit_listing(property_id integer) returns void language sql security invoker set search_path='' as $$
  select private.submit_listing(property_id)
$$;
revoke all on function private.submit_listing(integer),public.submit_listing(integer) from public,anon;
grant execute on function private.submit_listing(integer),public.submit_listing(integer) to authenticated;

create function private.check_account() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if not private.enabled() then raise exception 'Account suspended'; end if;
  return new;
end $$;
revoke all on function private.check_account() from public,anon,authenticated;
create trigger active_guest before insert on public.enquiries for each row execute function private.check_account();
create function private.moderate(op text, target text, reason text, version_at timestamptz)
returns void language plpgsql security definer set search_path='' as $$
declare person uuid; state private.members%rowtype; home public.listings%rowtype;
begin
  if not private.is_staff() then raise exception 'Console access required' using errcode='42501'; end if;
  reason := nullif(btrim(reason),'');
  if length(reason)>500 or (op in ('reject','suspend','unverify') and reason is null) then raise exception 'Enter a reason of up to 500 characters.'; end if;
  if op in ('approve','reject') then
    select owner into person from public.listings where id=target::integer;
  elsif op in ('verify','unverify','suspend','restore') then
    person:=target::uuid;
  else raise exception 'Unknown action'; end if;
  perform 1 from auth.users where id=person and deleted_at is null for update;
  if not found then raise exception 'Account not found'; end if;
  insert into private.members(id) values(person) on conflict do nothing;
  select * into state from private.members where id=person for update;
  if op in ('approve','reject') then
    select * into home from public.listings where id=target::integer and owner=person for update;
    if not found or version_at is distinct from home.updated_at or home.review not in ('pending','approved')
       or (op='approve' and home.review<>'pending') then raise exception 'Listing changed. Refresh and review again.'; end if;
    if op='approve' and (not state.verified or state.suspended or not exists(select from auth.users where id=person and email_confirmed_at is not null))
      then raise exception 'Verify the active owner before approval.'; end if;
    update public.listings set review=case when op='approve' then 'approved' else 'rejected' end,
      published=(op='approve'),review_note=case when op='reject' then reason else '' end where id=home.id;
  elsif op in ('verify','unverify') then
    if op='verify' and (state.suspended or not exists(select from public.listings where owner=person)
      or not exists(select from auth.users where id=person and email_confirmed_at is not null)) then
        raise exception 'An active owner with confirmed email is required.'; end if;
    update private.members set verified=(op='verify') where id=person;
  else
    if exists(select from private.staff where id=person) then raise exception 'Staff accounts are protected.'; end if;
    update private.members set suspended=(op='suspend') where id=person;
  end if;
  if op in ('suspend','unverify') then
    update public.listings set published=false,review='pending' where owner=person and published;
  end if;
  insert into private.moderation_log(actor,action,subject,reason) values(auth.uid(),op,target,reason);
end $$;
create function public.moderate(op text,target text,reason text default '',version_at timestamptz default null)
returns void language sql security invoker set search_path='' as $$
  select private.moderate(op,target,reason,version_at)
$$;
revoke all on function private.moderate(text,text,text,timestamptz),public.moderate(text,text,text,timestamptz) from public,anon;
grant execute on function private.moderate(text,text,text,timestamptz),public.moderate(text,text,text,timestamptz) to authenticated;

-- Only return information needed for review. Never expose calendar URLs, exact pins or auth secrets.
create function private.console_rows(section text,term text,filter_by text,page_num integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  if not private.is_staff() then raise exception 'Console access required' using errcode='42501'; end if;
  if page_num is null or page_num<0 or page_num>100000 then raise exception 'Invalid page'; end if;
  with records as (
    select u.id::text as id,u.email as title, coalesce(p.host,'Guest') as subtitle,u.created_at as created,
      case when m.suspended then 'suspended' when section='owners' then
        case when m.verified then 'verified' else 'unverified' end else 'active' end as status,
      jsonb_build_object('confirmed',u.email_confirmed_at is not null,'verified',coalesce(m.verified,false),
        'staff',s.id is not null,'count',p.total,'owner',u.id,'last',u.last_sign_in_at,
        'phones',p.phones) as info
    from auth.users u left join private.members m on m.id=u.id left join private.staff s on s.id=u.id
    cross join lateral (select count(*) total,string_agg(distinct nullif(l.host,''),', ') host,
      string_agg(distinct nullif(l.phone,''),', ') phones from public.listings l where l.owner=u.id) p
    where u.deleted_at is null and (section='users' or (section='owners' and p.total>0))
    union all
    select l.id::text,coalesce(nullif(l.name,''),'Untitled stay'),concat_ws(' · ',nullif(l.city,''),u.email),l.updated_at,l.review,
      jsonb_build_object('verified',coalesce(m.verified,false),'suspended',coalesce(m.suspended,false),
      'owner',l.owner,'host',l.host,'phone',l.phone,'description',l.description,'area',l.area,'kind',l.kind,
      'guests',l.guests,'bedrooms',l.bedrooms,'beds',l.beds,'baths',l.baths,'rate',l.rate,'monthly',l.monthly,
      'amenities',l.amenities,'rules',l.rules,'photos',case when l.review='draft' then '{}'::text[] else l.photos end,'note',l.review_note)
    from public.listings l join auth.users u on u.id=l.owner left join private.members m on m.id=l.owner where section='listings'
    union all
    select e.id::text,l.name,concat_ws(' · ',e.guest_name,l.host),e.created_at,e.status,
      jsonb_build_object('arrival',e.arrival,'departure',e.departure,'guests',e.guests,'message',e.message,'city',l.city,'listing',l.id)
    from public.enquiries e join public.listings l on l.id=e.listing_id where section='enquiries'
  ), matching as (
    select * from records r where (filter_by='' or r.status=filter_by)
      and (term='' or strpos(lower(concat_ws(' ',r.title,r.subtitle,r.id,r.info->>'phones',r.info->>'host',r.info->>'city',r.info->>'area')),lower(btrim(term)))>0)
  )
  select jsonb_build_object('total',(select count(*) from matching),'rows',coalesce((select jsonb_agg(to_jsonb(r)) from
    (select * from matching order by created desc,id limit 20 offset (20*page_num)) r),'[]'::jsonb),
    'counts',jsonb_build_object('users',(select count(*) from auth.users where deleted_at is null),
      'owners',(select count(distinct owner) from public.listings),
      'listings',(select count(*) from public.listings where review='pending'),
      'enquiries',(select count(*) from public.enquiries where status='pending'))) into result;
  return result;
end $$;
create function public.console_rows(section text,term text default '',filter_by text default '',page_num integer default 0)
returns jsonb language sql stable security invoker set search_path='' as $$
 select private.console_rows(section,term,filter_by,page_num)
$$;
revoke all on function private.console_rows(text,text,text,integer),public.console_rows(text,text,text,integer) from public,anon;
grant execute on function private.console_rows(text,text,text,integer),public.console_rows(text,text,text,integer) to authenticated;
