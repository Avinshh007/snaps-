-- Run against a disposable migrated Supabase database as postgres.
-- All fixtures and edits are rolled back. Never load on the live project.
begin;
insert into auth.users(id,email) values
  ('f0000000-0000-4000-8000-000000000001','owner@example.invalid'),
  ('f0000000-0000-4000-8000-000000000002','editor@example.invalid'),
  ('f0000000-0000-4000-8000-000000000003','inactive@example.invalid'),
  ('f0000000-0000-4000-8000-000000000004','unassigned@example.invalid');
insert into public.profiles(id,display_name,role,active) values
  ('f0000000-0000-4000-8000-000000000001','Test owner','owner',true),
  ('f0000000-0000-4000-8000-000000000002','Test editor','content_editor',true),
  ('f0000000-0000-4000-8000-000000000003','Inactive editor','content_editor',false);

set local role anon;
do $$
begin
  if (select count(*) from public.homepage_reels)<>4 or (select count(*) from public.media_library)<>4 then
    raise exception 'Public legacy reels did not seed correctly';
  end if;
  if (select count(*) from public.reviews)<>5 or (select count(*) from public.packages)<>51
    or (select count(*) from public.service_locations where booking_available)<>9
    or (select price from public.packages where legacy_key='pkg-1')<>19999 then
    raise exception 'Legacy content/public booking rates changed';
  end if;
  if (select value from public.site_settings where key='cms_enabled') is distinct from 'false'::jsonb then
    raise exception 'Cutover must initially be disabled';
  end if;
  begin
    insert into public.faqs(question,answer) values ('Unauthorized question','Unauthorized answer');
    raise exception 'Anonymous user wrote CMS content';
  exception when insufficient_privilege then null; end;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000003',true);
do $$
begin
  if not exists(select 1 from public.profiles where not active) then raise exception 'Cannot read own disabled profile'; end if;
  if (select count(*) from public.reviews)<>5 or (select count(*) from public.activity_logs)<>0 then
    raise exception 'Disabled user read staff rows'; end if;
  begin
    insert into public.faqs(question,answer) values ('Unauthorized question','Unauthorized answer');
    raise exception 'Disabled user wrote CMS content';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000004',true);
do $$
begin
  if exists(select 1 from public.profiles) then raise exception 'An unassigned user can see profiles'; end if;
  begin
    insert into public.profiles(id,display_name,role) values ('f0000000-0000-4000-8000-000000000004','Unassigned','owner');
    raise exception 'An unassigned user granted themselves an owner profile';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000002',true);
do $$
begin
  update public.site_settings set value='true' where key='cms_enabled';
  if found then raise exception 'Editor enabled production cutover'; end if;
  update public.profiles set role='owner' where id=auth.uid();
  if found then raise exception 'Editor promoted themselves'; end if;
  begin
    insert into public.media_library(id,title,category,resource_type,asset_state,public_id,format,bytes,version)
    values ('d0000000-0000-4000-8000-000000000001','Attempted bypass','Wedding','video','ready',
      'snaps_cms/d0000000-0000-4000-8000-000000000001','mp4',1000,15);
    raise exception 'Editor created a ready asset without reservation';
  exception when raise_exception then
    if sqlerrm not like 'Only a new private upload%' then raise; end if;
  end;
end $$;

insert into public.media_library(id,title,category,resource_type,asset_state,public_id)
values ('d0000000-0000-4000-8000-000000000001','Test test reel','Wedding','video','pending',
  'snaps_cms/d0000000-0000-4000-8000-000000000001'),
 ('d0000000-0000-4000-8000-000000000002','Draft thumbnail','Wedding','image','pending',
  'snaps_cms/d0000000-0000-4000-8000-000000000002');
insert into public.monthly_albums(id,month,title)
values ('a0000000-0000-4000-8000-000000000001','2030-01-01','Example unpublished album');
select public.set_reel_destinations('d0000000-0000-4000-8000-000000000001',true,false,array['a0000000-0000-4000-8000-000000000001']::uuid[]);
update public.media_library set asset_state='ready',format='mp4',bytes=102400,version=12345,
  thumbnail_id='d0000000-0000-4000-8000-000000000002' where id='d0000000-0000-4000-8000-000000000001';
update public.media_library set asset_state='ready',format='jpg',bytes=1024,version=12346
  where id='d0000000-0000-4000-8000-000000000002';
do $$
begin
  if not public.can_view_media('d0000000-0000-4000-8000-000000000001') then raise exception 'Editor cannot preview draft'; end if;
  begin
    insert into public.reviews(customer_name,event_type,rating,description,photo_id)
    values ('Test reviewer','Wedding',5,'Test description','d0000000-0000-4000-8000-000000000002');
    raise exception 'Photo consent was bypassed';
  exception when check_violation then null; end;
  begin
    perform public.begin_media_delete('d0000000-0000-4000-8000-000000000001');
    raise exception 'Editor was allowed to physically remove media';
  exception when insufficient_privilege then null; end;
end $$;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$
begin
  if (select count(*) from public.homepage_reels)<>4
      or exists(select 1 from public.monthly_albums) or exists(select 1 from public.album_reels)
      or public.can_view_media('d0000000-0000-4000-8000-000000000001') then
    raise exception 'Pending/draft records were visible to public';
  end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000002',true);
update public.media_library set status='published' where id='d0000000-0000-4000-8000-000000000001';
select public.reorder_content('faqs',array(
  select id from public.faqs where legacy_key in ('faq-4','faq-5') order by legacy_key desc));
do $$
begin
  if (select display_order from public.faqs where legacy_key='faq-1')<>0
     or (select display_order from public.faqs where legacy_key='faq-5')<>3 then
    raise exception 'Partial reorder pushed a later page to the top';
  end if;
end $$;
select public.reorder_content('homepage_reels',array(
  select id from public.homepage_reels order by (media_id='d0000000-0000-4000-8000-000000000001') desc,display_order,id));
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$
begin
  if not public.can_view_media('d0000000-0000-4000-8000-000000000001')
      or public.can_view_media('d0000000-0000-4000-8000-000000000002')
      or (select display_order from public.homepage_reels where media_id='d0000000-0000-4000-8000-000000000001')<>0
      or exists(select 1 from public.album_reels) then
    raise exception 'Publishing, reordering or draft-thumbnail gating failed';
  end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000002',true);
update public.media_library set status='published' where id='d0000000-0000-4000-8000-000000000002';
update public.monthly_albums set status='published' where id='a0000000-0000-4000-8000-000000000001';
select public.set_reel_destinations('d0000000-0000-4000-8000-000000000001',false,false,array['a0000000-0000-4000-8000-000000000001']::uuid[]);
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$
begin
  if not public.can_view_media('d0000000-0000-4000-8000-000000000002')
      or (select count(*) from public.album_reels)<>1 then raise exception 'Album and thumbnail publication failed'; end if;
  if exists(select 1 from public.homepage_reels where media_id='d0000000-0000-4000-8000-000000000001')
      then raise exception 'Removed homepage placement is still visible'; end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000001',true);
update public.site_settings set value='true' where key='cms_enabled';
do $$
begin
  begin
    update public.profiles set active=false where id=auth.uid();
    raise exception 'Last owner disabled themself';
  exception when raise_exception then if sqlerrm not like 'At least one active owner%' then raise; end if; end;
  begin
    update public.site_settings set value='false' where key='cms_enabled';
    raise exception 'Cutover was reverted';
  exception when raise_exception then if sqlerrm not like 'CMS cutover cannot%' then raise; end if; end;
  begin
    perform public.begin_media_delete('d0000000-0000-4000-8000-000000000001');
    raise exception 'Live media was deleted';
  exception when raise_exception then if sqlerrm not like 'Archive the media%' then raise; end if; end;
  if not exists(select 1 from public.activity_logs where table_name='media_library' and action='publish'
    and actor_id='f0000000-0000-4000-8000-000000000002') then raise exception 'Publishing was not audited'; end if;
end $$;
do $$
begin
  delete from public.album_reels where media_id='d0000000-0000-4000-8000-000000000001';
  if found then raise exception 'Owner removed a published placement before archiving it'; end if;
  delete from public.homepage_reels where media_id='d0000000-0000-4000-8000-000000000001';
  if not found or not public.can_view_media('d0000000-0000-4000-8000-000000000001') then
    raise exception 'Removing an archived placement affected shared media';
  end if;
end $$;
select public.set_reel_destinations('d0000000-0000-4000-8000-000000000001',false,false,'{}');
update public.media_library set status='archived' where id='d0000000-0000-4000-8000-000000000001';
do $$
begin
  if (public.begin_media_delete('d0000000-0000-4000-8000-000000000001')->>'asset_state') <> 'deleting' then
    raise exception 'Delete reservation did not transition';
  end if;
  begin
    update public.media_library set status='published' where id='d0000000-0000-4000-8000-000000000001';
    raise exception 'Re-publishing deleting media succeeded';
  exception when check_violation then null; end;
end $$;
select public.finish_media_delete('d0000000-0000-4000-8000-000000000001');

set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$
begin
  if public.can_view_media('d0000000-0000-4000-8000-000000000001')
      or public.can_view_media('d0000000-0000-4000-8000-000000000002')
      or exists(select 1 from public.album_reels) then
    raise exception 'Delete/unpublish did not close access, including orphan thumbnails';
  end if;
end $$;
rollback;
