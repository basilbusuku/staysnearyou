-- Invalidation only. The existing saved_stays SELECT policy still controls reads.
create policy saved_stay_listener on realtime.messages
for select to authenticated using (
  extension = 'broadcast' and (select realtime.topic()) = 'saved:' || (select auth.uid())::text
);

create or replace function private.signal_saved_stays()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send('{}'::jsonb, 'changed',
    'saved:' || coalesce(new.user_id, old.user_id)::text, true);
  return null;
end;
$$;
revoke all on function private.signal_saved_stays() from public, anon, authenticated;
create trigger saved_stay_changed after insert or delete on public.saved_stays
for each row execute function private.signal_saved_stays();
