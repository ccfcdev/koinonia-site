begin;
-- No auth user is created. The browser generates a distinct, private key per story.
create function public.k26_day() returns int language sql stable security invoker
set search_path = '' as $$
  select (now() at time zone 'Africa/Lusaka')::date - date '2026-12-17'
$$;
revoke all on function public.k26_day() from public;
grant execute on function public.k26_day() to anon, authenticated;

create table public.k26_stories (
  id uuid primary key,
  removal_key uuid not null check (removal_key <> id),
  day smallint not null check (day between 1 and 3),
  session_start text check (session_start = 'other' or session_start ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  created_at timestamptz not null default now(),
  published boolean not null default false,
  withdrawn boolean not null default false check (not (published and withdrawn)),
  body text not null default '' check (length(body) <= 300),
  media_path text unique,
  check (media_path is not null or length(trim(body)) > 0),
  check (media_path is null or media_path ~ ('^' || day || '/' || id::text || '[.](jpg|png|webp|mp4|mov|webm)$'))
);
create index k26_recent on public.k26_stories(day,created_at desc) where published;
alter table public.k26_stories enable row level security;
revoke all on public.k26_stories from public,anon,authenticated;
grant select(id,day,session_start,created_at,body,media_path,published),
      insert(id,day,session_start,body,media_path,removal_key), update(published,withdrawn)
  on public.k26_stories to anon,authenticated;

-- The key is set only inside a single PostgREST RPC transaction, never in a URL.
create policy "K26 read" on public.k26_stories for select to anon,authenticated using (
  -- Day 10 ends at midnight on 28 December in Lusaka.
  (select public.k26_day()) between day and 10
  and (published or removal_key::text = current_setting('k26.story_key',true))
);
create policy "K26 archive" on public.k26_stories for select to authenticated using (
  published and (select public.k26_day()) >= 11
  and (select public.current_role()) in ('member','blogger','media','leader','admin','master_admin')
  and exists (select 1 from public.member_cards where id = (select auth.uid()))
);
create policy "K26 reserve" on public.k26_stories for insert to anon,authenticated
  with check (day = (select public.k26_day()) and not published);
create policy "K26 publish" on public.k26_stories for update to anon,authenticated
  using (not published and not withdrawn and removal_key::text = current_setting('k26.story_key',true))
  with check (published and day = (select public.k26_day()));
-- Keep withdrawn IDs reserved so old object paths cannot be reclaimed.
create policy "K26 withdraw" on public.k26_stories for update to anon,authenticated
  using (removal_key::text = current_setting('k26.story_key',true))
  with check (withdrawn and not published);
create policy "K26 moderator read" on public.k26_stories for select to authenticated
  using (withdrawn and (select public.current_role()) in ('leader','admin','master_admin'));
create policy "K26 moderate" on public.k26_stories for update to authenticated
  using (published and (select public.current_role()) in ('leader','admin','master_admin'))
  with check (withdrawn and not published);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('k26-stories','k26-stories',false,26214400,
  array['image/jpeg','image/png','image/webp','video/mp4','video/quicktime','video/webm']);

-- Storage can check a pending upload by exact UUID path without listing drafts or keys.
create schema k26_internal;
revoke all on schema k26_internal from public;
grant usage on schema k26_internal to anon,authenticated;
create function k26_internal.pending(path text) returns boolean language sql stable
security definer set search_path = '' as $$
  select exists(select 1 from public.k26_stories s where s.media_path = path
    and not s.published and not s.withdrawn and s.day = public.k26_day()
    and s.created_at > now() - interval '15 minutes')
$$;
revoke all on function k26_internal.pending(text) from public;
grant execute on function k26_internal.pending(text) to anon,authenticated;
create policy "K26 upload" on storage.objects for insert to anon,authenticated with check (
  bucket_id = 'k26-stories' and k26_internal.pending(name)
);
create policy "K26 view media" on storage.objects for select to anon,authenticated using (
  bucket_id = 'k26-stories'
  -- Permit direct downloads and the transaction-local publication check only.
  -- No signing operation can mint a link that outlives public access.
  and (storage.allow_only_operation('storage.object.get_authenticated')
       or nullif(current_setting('k26.story_key',true),'') is not null)
  and exists (
    select 1 from public.k26_stories s where s.media_path = objects.name)
);
create policy "K26 staff read" on storage.objects for select to authenticated using (
  storage.allow_only_operation('storage.object.delete_many') and
  bucket_id = 'k26-stories' and (select public.current_role()) in ('leader','admin','master_admin')
);
create policy "K26 staff cleanup" on storage.objects for delete to authenticated using (
  bucket_id = 'k26-stories' and (select public.current_role()) in ('leader','admin','master_admin')
);

create function public.k26_story_action(story_id uuid, story_key uuid, withdraw boolean)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  perform set_config('k26.story_key',story_key::text,true);
  if withdraw then
    update public.k26_stories set withdrawn=true,published=false where id=story_id and published;
  else
    update public.k26_stories s set published=true
      where s.id=story_id and s.created_at > now() - interval '15 minutes'
      and (s.media_path is null or exists (
        select 1 from storage.objects o where o.bucket_id='k26-stories' and o.name=s.media_path
        and split_part(o.metadata->>'mimetype','/',1) =
          case when s.media_path ~ '[.](jpg|png|webp)$' then 'image' else 'video' end
      ));
  end if;
  return found;
end $$;
revoke all on function public.k26_story_action(uuid,uuid,boolean) from public;
grant execute on function public.k26_story_action(uuid,uuid,boolean) to anon,authenticated;
notify pgrst, 'reload schema';
commit;
