create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- A separate, per-installation credential used only by the scheduler.
create table public.calendar_scheduler (
  singleton boolean primary key default true check(singleton),
  token uuid not null default gen_random_uuid()
);
alter table public.calendar_scheduler enable row level security;
revoke all on public.calendar_scheduler from public,anon,authenticated;
grant select on public.calendar_scheduler to service_role;
create policy scheduler_only on public.calendar_scheduler for select to service_role using(true);
insert into public.calendar_scheduler default values;

create index listings_feed_idx on public.listings(synced_at nulls first) where feed <> '';
create function private.sync_calendars() returns void language plpgsql security invoker set search_path='' as $$
begin
  if exists(select 1 from public.listings where feed <> '') then
    perform net.http_post(
      url:='https://kkyqysebxbsxavsjbuxd.supabase.co/functions/v1/sync-calendar',
      headers:=jsonb_build_object('Content-Type','application/json','x-schedule-token',
         (select token from public.calendar_scheduler)),
      body:='{}'::jsonb, timeout_milliseconds:=90000);
  end if;
end $$;
revoke all on function private.sync_calendars() from public,anon,authenticated;
select cron.schedule('refresh-stay-calendars','*/15 * * * *','select private.sync_calendars()');
