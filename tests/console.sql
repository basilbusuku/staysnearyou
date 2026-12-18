-- Disposable identities and changes only. Run this file as one transaction.
begin;
insert into auth.users(id,email,email_confirmed_at) values
('00000000-0000-4000-8000-000000000051','reviewer@example.invalid',now()),
('00000000-0000-4000-8000-000000000052','applicant@example.invalid',now());
insert into private.staff values('00000000-0000-4000-8000-000000000051');
insert into public.listings(id,owner,name,host,phone,city,area,description,lat,lng,rate,photos) overriding system value
values (-102,'00000000-0000-4000-8000-000000000052','Test review','QA','254700000000','Nairobi','Test','Transaction only',-1.29,36.81,1000,array['-102/a.jpg']);
insert into storage.objects(bucket_id,name,owner_id) values('stay-photos','-102/a.jpg','00000000-0000-4000-8000-000000000052');
set local role anon;
do $$ begin
  begin perform public.console_rows('users'); raise exception 'anon leaked'; exception when insufficient_privilege then null; end;
end $$;
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000052';
do $$ begin
  begin perform public.console_rows('users'); raise exception 'non-admin leaked'; exception when insufficient_privilege then null; end;
  begin perform public.moderate('verify',auth.uid()::text); raise exception 'self-grant'; exception when insufficient_privilege then null; end;
  begin update public.listings set published=true where id=-102; raise exception 'publish bypass'; exception when check_violation then null; end;
  perform public.submit_listing(-102);
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000051';
do $$ declare owner_id text:='00000000-0000-4000-8000-000000000052'; v timestamptz;
begin
  if public.console_rows('owners','applicant')->>'total'<>'1' or public.console_rows('users','reviewer')->>'total'<>'1' then raise exception 'user search'; end if;
  v:=(public.console_rows('listings','Test review','pending')#>>'{rows,0,created}')::timestamptz;
  begin perform public.moderate('approve','-102','',v); raise exception 'unverified bypass'; exception when raise_exception then if sqlerrm not like 'Verify the active%' then raise; end if; end;
  perform public.moderate('reject','-102','Improve photos',v);
  if public.console_rows('listings','Test review','rejected')#>>'{rows,0,info,note}' is distinct from 'Improve photos' then raise exception 'rejection failed'; end if;
  perform public.moderate('verify',owner_id);
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000052';
select public.submit_listing(-102);
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000051';
do $$ declare v timestamptz;
begin
  v:=(public.console_rows('listings','Test review','pending')#>>'{rows,0,created}')::timestamptz;
  perform public.moderate('approve','-102','',v);
  if not exists(select from public.catalog() x where x->>'id'='-102') then raise exception 'not published'; end if;
  perform public.submit_enquiry('00000000-0000-4000-8000-000000000053',-102,'Console Guest','254700000000',null,current_date+10,current_date+13,2,false);
  if public.console_rows('enquiries','Console Guest','pending')->>'total'<>'1' then raise exception 'monitoring failed'; end if;
  if not exists(select from public.catalog() x where x->>'id'='-102' and x->>'verified'='true') then raise exception 'missing verified badge'; end if;
  perform public.moderate('unverify','00000000-0000-4000-8000-000000000052','Internal test reason');
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000052';
do $$ begin
  if public.account_access()->>'active'<>'true' or public.account_access()->>'verified'<>'false' then raise exception 'owner state';end if;
  if not exists(select from public.listings where id=-102 and review='pending' and not published) then raise exception 'revocation';end if;
  perform public.request_verification();
  perform public.request_verification();
  if public.account_access()->>'requested' is null then raise exception 'missing request'; end if;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000051';
do $$ declare v timestamptz; begin
  if public.console_rows('owners','applicant','requested')->>'total'<>'1' then raise exception 'request queue'; end if;
  perform public.moderate('verify','00000000-0000-4000-8000-000000000052');
  if public.console_rows('owners','applicant','requested')->>'total'<>'0' then raise exception 'queue not cleared'; end if;
  v:=(public.console_rows('listings','Test review','pending')#>>'{rows,0,created}')::timestamptz;
  perform public.moderate('approve','-102','',v);
  perform public.moderate('suspend','00000000-0000-4000-8000-000000000052','Review');
  if exists(select from public.catalog() x where x->>'id'='-102') then raise exception 'suspended still public'; end if;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000052';
do $$ begin
  begin perform public.request_verification();raise exception 'suspension bypass';exception when raise_exception then if sqlerrm not like 'An active account%' then raise; end if;end;
  if exists(select from public.listings where id=-102) then raise exception 'suspension failed'; end if;
  if exists(select from storage.objects where bucket_id='stay-photos' and name='-102/a.jpg') then raise exception 'suspended photo access'; end if;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000051';
select public.moderate('restore','00000000-0000-4000-8000-000000000052');
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000052';
update public.listings set name='Edited' where id=-102;
do $$ begin if not exists(select from public.listings where id=-102 and review='draft' and not published) then raise exception 'editing failed'; end if; end $$;
reset role;
do $$ begin if (select count(*) from private.moderation_log where actor='00000000-0000-4000-8000-000000000052' and action='request_verification')<>1 then raise exception 'duplicate requests';end if;end $$;
select 'Console tests passed' as result;
rollback;
