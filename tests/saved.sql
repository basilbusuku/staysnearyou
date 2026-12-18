begin;
insert into auth.users(id) values
 ('00000000-0000-4000-8000-000000000081'),('00000000-0000-4000-8000-000000000082');
insert into public.listings(id,owner,name,host,phone,city,area,description,lat,lng,rate,photos,published,review) overriding system value
values (-108,'00000000-0000-4000-8000-000000000081','Test suite','QA','254700000000','Nairobi','Test','Transaction only',-1.29,36.81,1000,array['test.jpg'],true,'approved');
insert into public.listings(id,owner) overriding system value values (-109,'00000000-0000-4000-8000-000000000081');
set local role anon;
do $$ begin
  begin perform 1 from public.saved_stays; raise exception 'anonymous read'; exception when insufficient_privilege then null; end;
end $$;
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000082';
insert into public.saved_stays(user_id,listing_id) values(auth.uid(),-108);
insert into public.saved_stays(user_id,listing_id) values(auth.uid(),-108)
  on conflict (user_id,listing_id) do nothing;
do $$ begin
  begin insert into public.saved_stays(user_id,listing_id) values(auth.uid(),-108); raise exception 'duplicate'; exception when unique_violation then null; end;
  begin insert into public.saved_stays(user_id,listing_id) values(auth.uid(),-109); raise exception 'draft saved'; exception when insufficient_privilege then null; end;
  begin insert into public.saved_stays(user_id,listing_id) values('00000000-0000-4000-8000-000000000081',-108); raise exception 'wrong owner'; exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000081';
do $$ begin
  if exists(select from public.saved_stays) then raise exception 'private saves visible'; end if;
  delete from public.saved_stays where listing_id=-108;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000082';
do $$ begin
  if (select count(*) from public.saved_stays)<>1 then raise exception 'save lost'; end if;
  delete from public.saved_stays where listing_id=-108;
  if exists(select from public.saved_stays) then raise exception 'unsave failed'; end if;
end $$;
select 'Saved stay tests passed' as result;
rollback;
