-- Only staff can change verification. A request is not a grant.
alter table private.members add column requested_at timestamptz;
create index owner_requests on private.members(requested_at) where requested_at is not null;
create function private.finish_verification() returns trigger language plpgsql set search_path='' as $$
begin
  new.requested_at=null;
  return new;
end $$;
revoke all on function private.finish_verification() from public,anon,authenticated;
create trigger finish_verification before update of verified on private.members
  for each row execute function private.finish_verification();

create function private.owner_access() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('admin',private.is_staff(),'active',private.enabled(),
    'verified',coalesce(m.verified,false),'requested',m.requested_at)
  from (select auth.uid() as id) u left join private.members m using(id)
$$;
create or replace function public.account_access() returns jsonb language sql stable security invoker set search_path='' as $$
  select private.owner_access()
$$;
create function private.request_verification() returns void language plpgsql security definer set search_path='' as $$
declare person uuid:=auth.uid();
begin
  perform 1 from auth.users where id=person and email_confirmed_at is not null and deleted_at is null for update;
  if not found or not private.enabled() then raise exception 'An active account with a confirmed email is required.'; end if;
  if not exists(select from public.listings where owner=person and review='pending') then
    raise exception 'Submit a listing before requesting verification.';
  end if;
  insert into private.members (id,requested_at) values(person,now())
  on conflict (id) do update set requested_at=excluded.requested_at
    where not members.verified and not members.suspended and members.requested_at is null;
  if found then
    insert into private.moderation_log(actor,action,subject) values(person,'request_verification',person::text);
  end if;
end $$;
create function public.request_verification() returns void language sql security invoker set search_path='' as $$
  select private.request_verification()
$$;
revoke all on function private.owner_access(),private.request_verification(),public.request_verification() from public,anon,authenticated;
grant execute on function private.owner_access(),private.request_verification(),public.request_verification() to authenticated;

create or replace function private.console_rows(section text,term text,filter_by text,page_num integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  if not private.is_staff() then raise exception 'Console access required' using errcode='42501'; end if;
  if page_num is null or page_num<0 or page_num>100000 then raise exception 'Invalid page'; end if;
  with records as (
    select u.id::text as id,u.email as title, coalesce(p.host,'Guest') as subtitle,u.created_at as created,
      case when m.suspended then 'suspended' when section='owners' then
        case when m.verified then 'verified' when m.requested_at is not null then 'requested' else 'unverified' end else 'active' end as status,
      jsonb_build_object('confirmed',u.email_confirmed_at is not null,'verified',coalesce(m.verified,false),
        'staff',s.id is not null,'count',p.total,'owner',u.id,'last',u.last_sign_in_at,
        'phones',p.phones,'requested',m.requested_at) as info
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
      'requests',(select count(*) from private.members m where requested_at is not null and not suspended and exists(select from public.listings where owner=m.id)),
      'listings',(select count(*) from public.listings where review='pending'),
      'enquiries',(select count(*) from public.enquiries where status='pending'))) into result;
  return result;
end $$;

create or replace function private.catalog() returns setof jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',id,'name',name,'kind',kind,
    'verified',exists(select from private.members m where m.id=listings.owner and m.verified and not m.suspended),'host',host,'phone',phone,
    'city',city,'area',area,'description',description,'rules',rules,'guests',guests,
    'bedrooms',bedrooms,'beds',beds,'baths',baths,'photos',photos,'amenities',amenities,
    'rate',rate,'monthly',monthly,'blocks',blocks || coalesce((select jsonb_agg(jsonb_build_array(e.arrival,e.departure))
      from public.enquiries e where e.listing_id=listings.id and e.status='confirmed' and e.departure>current_date),'[]'::jsonb),
    'stale',feed<>'' and (sync_error is not null or synced_at<now()-interval '1 hour'),
    'position',jsonb_build_array(round(lat*50)/50,round(lng*50)/50))
  from public.listings where published order by updated_at desc
$$;
