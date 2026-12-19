begin;

-- Some hosted Storage versions use the legacy get_authenticated_info name
-- for the same direct download route. Keep both operations subject to story RLS.
alter policy "K26 view media" on storage.objects using (
  bucket_id = 'k26-stories'
  and (storage.allow_only_operation('storage.object.get_authenticated')
       or storage.allow_only_operation('object.get_authenticated_info')
       or nullif(current_setting('k26.story_key',true),'') is not null)
  and exists (
    select 1 from public.k26_stories s where s.media_path = objects.name)
);

commit;
