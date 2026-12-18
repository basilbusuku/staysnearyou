-- Disposable database only. No messages are dispatched because the transaction rolls back.
begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000011'),('00000000-0000-4000-8000-000000000012');
insert into public.listings(id,owner,name,host,phone,city,area,description,lat,lng,rate,photos,published,review) overriding system value
values (-100,'00000000-0000-4000-8000-000000000011','Test suite','QA','254700000000','Nairobi','Test','Transaction only',-1.29,36.81,1000,array['test.jpg'],true,'approved');
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000011';
insert into public.host_whatsapp(phone) values('254700000000');
reset role;
update public.host_whatsapp set challenge=null,verified_at=now() where owner='00000000-0000-4000-8000-000000000011';
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000012';
select public.submit_enquiry('00000000-0000-4000-8000-000000000041',-100,'Test Guest','254700000000',null,current_date+10,current_date+13,2,false);
select public.submit_enquiry('00000000-0000-4000-8000-000000000041',-100,'Test Guest','254700000000',null,current_date+10,current_date+13,2,false);
do $$ begin if (select count(*) from public.guest_trips())<>1 or exists(select 1 from public.guest_trips() t where t->>'pin' is not null) then raise exception 'premature location disclosure';end if;end $$;
set local request.jwt.claim.sub='';
set local role anon;
do $$ begin
 if not exists(select from public.catalog() c where c->>'id'='-100'
   and not (c ?| array['phone','email','lat','lng','feed','owner'])) then
   raise exception 'catalog privacy regression';
 end if;
end $$;
select public.submit_enquiry('00000000-0000-4000-8000-000000000042',-100,'Test Guest','254700000001','test@example.invalid',current_date+11,current_date+15,1,false);
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000012';
do $$ begin if exists(select from public.enquiries where listing_id=-100) then raise exception 'owner isolation failed'; end if; end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000011';
update public.enquiries set status='confirmed' where id='00000000-0000-4000-8000-000000000041';
do $$ begin
 begin
   delete from public.listings where id=-100;
   raise exception 'removed booked listing';
 exception when raise_exception then if sqlerrm not like 'Resolve active%' then raise; end if; end;
 begin
   update public.listings set lat=-1.31 where id=-100;
   raise exception 'changed confirmed pin';
 exception when raise_exception then if sqlerrm not like 'Resolve active%' then raise; end if; end;
end $$;
do $$ begin
 begin update public.enquiries set status='confirmed' where id='00000000-0000-4000-8000-000000000042'; raise exception 'Overlap accepted';
 exception when exclusion_violation then null; end;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000012';
do $$ begin if (select count(*) from public.guest_trips() t where t->>'pin' is not null)<>1 then raise exception 'missing pin';end if;end $$;
reset role;
select (select count(*) from public.owner_notifications where channel='whatsapp' and enquiry_id in (select id from public.enquiries where listing_id=-100)) as wa_jobs, (select count(*) from public.enquiries where listing_id=-100) as requests,
(select count(*) from public.owner_notifications where kind='reminder' and enquiry_id='00000000-0000-4000-8000-000000000041') as reminders,
(select c->'blocks' from public.catalog() c where c->>'id'='-100') as blocked;
rollback;
