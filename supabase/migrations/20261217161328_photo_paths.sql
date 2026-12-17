-- Qualify the object path so it cannot resolve to the listing title.
alter policy upload_images on storage.objects
  with check(bucket_id='stay-photos' and name ~ '^[0-9]+/[0-9a-f-]+\.jpg$'
    and exists(select 1 from public.listings l where l.owner=(select auth.uid())
    and l.id::text=split_part(storage.objects.name,'/',1)));
