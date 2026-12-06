begin;
create schema if not exists cms_private;
revoke all on schema cms_private from public;
grant usage on schema cms_private to anon, authenticated;

create domain public.cms_order as integer check (value between 0 and 1000000);
create type public.cms_status as enum ('draft','published','archived');
create type public.cms_role as enum ('owner','content_editor');

create table public.profiles (
  id uuid primary key references auth.users on delete restrict,
  display_name text not null check (char_length(trim(display_name)) between 1 and 120),
  role public.cms_role not null default 'content_editor',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.media_library (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 200),
  category text not null check (char_length(trim(category)) between 1 and 80),
  event_date date,
  description text not null default '' check (char_length(description) <= 6000),
  resource_type text not null check (resource_type in ('video','image')),
  public_id text unique check (public_id = 'snaps_cms/' || id::text),
  format text,
  bytes bigint,
  version bigint,
  asset_state text not null default 'none' check (asset_state in ('none','pending','ready','deleting')),
  thumbnail_id uuid references public.media_library on delete restrict check (thumbnail_id <> id),
  legacy_url text check (legacy_url ~ '^https://www\.instagram\.com/reel/[a-zA-Z0-9_-]+/([?][^[:space:]]*)?$'),
  legacy_thumbnail text check (legacy_thumbnail in ('wedding1.jpg','wedding2.jpg','babyday.jpg','car.jpg')),
  legacy_creator text check (char_length(legacy_creator) <= 120),
  portfolio boolean not null default false,
  status public.cms_status not null default 'draft',
  display_order public.cms_order not null default 0,
  legacy_key text unique,
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (thumbnail_id is null or resource_type = 'video'),
  check (not portfolio or resource_type = 'video'),
  check ((resource_type='video' and format in ('mp4','mov') and bytes between 1 and 80000000)
      or (resource_type='image' and format in ('jpg','jpeg','png','webp') and bytes between 1 and 8000000)
      or (format is null and bytes is null)),
  check ((format is null) = (bytes is null)),
  check (version is null or version > 0),
  check (
    (asset_state='none' and public_id is null and bytes is null and format is null and version is null)
    or (asset_state='pending' and public_id is not null and bytes is null and format is null and version is null and status <> 'published')
    or (asset_state='ready' and public_id is not null and bytes is not null and format is not null and version is not null)
    or (asset_state='deleting' and status='archived')
  ),
  check (asset_state='none' or (legacy_url is null and legacy_thumbnail is null and legacy_creator is null)),
  check (status <> 'published' or asset_state='ready' or
    (asset_state='none' and legacy_url is not null and resource_type='video'))
);
create table public.homepage_reels (
  id uuid primary key default gen_random_uuid(),
  media_id uuid not null unique references public.media_library on delete restrict,
  status public.cms_status not null default 'draft',
  display_order public.cms_order not null default 0,
  legacy_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.monthly_albums (
  id uuid primary key default gen_random_uuid(),
  month date not null unique check (extract(day from month)=1 and month between date '2000-01-01' and date '2100-01-01'),
  title text not null check (char_length(trim(title)) between 1 and 200),
  description text not null default '' check (char_length(description) <= 6000),
  status public.cms_status not null default 'draft',
  display_order public.cms_order not null default 0,
  legacy_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.album_reels (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.monthly_albums on delete restrict,
  media_id uuid not null references public.media_library on delete restrict,
  status public.cms_status not null default 'draft',
  display_order public.cms_order not null default 0,
  legacy_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (album_id,media_id)
);
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check (char_length(trim(customer_name)) between 1 and 200),
  event_type text not null check (char_length(trim(event_type)) between 1 and 120),
  rating smallint not null check (rating between 1 and 5),
  description text not null check (char_length(trim(description)) between 1 and 6000),
  photo_id uuid references public.media_library on delete restrict,
  photo_consent boolean not null default false,
  legacy_photo text check (legacy_photo in ('review1.png','review2.png','review3.png','review4.png','review5.png')),
  legacy_video_url text check (legacy_video_url ~ '^https://www\.instagram\.com/reel/[a-zA-Z0-9_-]+/([?][^[:space:]]*)?$'),
  city text not null default '' check (char_length(city) <= 120),
  platform text not null default '' check (char_length(platform) <= 60),
  status public.cms_status not null default 'draft',
  display_order public.cms_order not null default 0,
  legacy_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (photo_id is null or photo_consent)
);
create table public.packages (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 200),
  category text not null check (char_length(trim(category)) between 1 and 80),
  price numeric(12,2) check (price >= 0),
  duration text not null check (char_length(trim(duration)) between 1 and 250),
  reel_count integer check (reel_count between 0 and 10000),
  inclusions text[] not null default '{}' check (cardinality(inclusions) <= 40 and char_length(array_to_string(inclusions,' ')) <= 8000),
  featured boolean not null default false,
  available boolean not null default true,
  booking_only boolean not null default false,
  image text not null default '' check (image = '' or (char_length(image) <= 2048 and image ~ '^https://[^[:space:]]+$')),
  badge text not null default '' check (char_length(badge) <= 80),
  status public.cms_status not null default 'draft',
  display_order public.cms_order not null default 0,
  legacy_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index packages_category_title_active on public.packages(lower(category),lower(title)) where status <> 'archived';

create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null check (char_length(trim(question)) between 1 and 300),
  answer text not null check (char_length(trim(answer)) between 1 and 6000),
  category text not null default 'General' check (char_length(trim(category)) between 1 and 120),
  status public.cms_status not null default 'draft',
  display_order public.cms_order not null default 0,
  legacy_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.service_locations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  booking_available boolean not null default true,
  status public.cms_status not null default 'draft',
  display_order public.cms_order not null default 0,
  legacy_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index service_locations_name_active on public.service_locations(lower(name)) where status <> 'archived';
create table public.site_settings (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key in ('cms_enabled','contact_number','whatsapp_number','instagram_url','social_links','contact_email','announcement')),
  value jsonb not null check (octet_length(value::text) <= 8000),
  status public.cms_status not null default 'draft',
  display_order public.cms_order not null default 0,
  legacy_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (case
    when key='cms_enabled' then jsonb_typeof(value)='boolean' and status='published'
    when key in ('contact_number','whatsapp_number') then jsonb_typeof(value)='string' and (value #>> '{}') ~ '^\+?[0-9]{8,15}$'
    when key='instagram_url' then jsonb_typeof(value)='string' and (value #>> '{}') ~ '^https://(www\.)?instagram\.com/[A-Za-z0-9_./?&=%-]+$'
    when key='contact_email' then jsonb_typeof(value)='string' and (value #>> '{}') ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    when key='social_links' then jsonb_typeof(value)='object'
    else jsonb_typeof(value)='string' end)
);
create table public.offers (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 200),
  description text not null check (char_length(trim(description)) between 1 and 6000),
  starts_at timestamptz,
  ends_at timestamptz,
  status public.cms_status not null default 'draft',
  display_order public.cms_order not null default 0,
  legacy_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (starts_at is null or ends_at is null or starts_at < ends_at)
);
create table public.activity_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users on delete set null,
  table_name text not null,
  record_id uuid not null,
  action text not null check (action in ('create','update','publish','unpublish','archive','restore','delete')),
  created_at timestamptz not null default now()
);
create index activity_logs_recent on public.activity_logs(created_at desc,id desc);
create index activity_logs_record on public.activity_logs(table_name,record_id,created_at desc);
create index album_reels_media_idx on public.album_reels(media_id);
create index album_reels_album_idx on public.album_reels(album_id);
create index reviews_photo_idx on public.reviews(photo_id) where photo_id is not null;
create index media_thumbnail_idx on public.media_library(thumbnail_id) where thumbnail_id is not null;

create function cms_private.is_management(required_role public.cms_role default null)
returns boolean language sql stable security definer set search_path=''
as $$
  select exists(select 1 from public.profiles p where p.id=auth.uid() and p.active
    and (required_role is null or p.role=required_role))
$$;

create function cms_private.reel_is_live(target uuid)
returns boolean language sql stable security definer set search_path=''
as $$
  select exists (
    select 1 from public.media_library m where m.id=target
    and m.status='published' and m.resource_type='video'
    and (m.asset_state='ready' or (m.asset_state='none' and m.legacy_url is not null))
    and (m.portfolio
      or exists(select 1 from public.homepage_reels h where h.media_id=m.id and h.status='published')
      or exists(select 1 from public.album_reels ar join public.monthly_albums a on a.id=ar.album_id
        where ar.media_id=m.id and ar.status='published' and a.status='published'))
  )
$$;

create function cms_private.reel_is_publishable(target uuid)
returns boolean language sql stable security definer set search_path=''
as $$
  select exists (
    select 1 from public.media_library m where m.id=target
    and m.status='published' and m.resource_type='video'
    and (m.asset_state='ready' or (m.asset_state='none' and m.legacy_url is not null))
  )
$$;

create function public.can_view_media(media_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$
  select exists (
    select 1 from public.media_library m where m.id=media_id and m.asset_state<>'deleting' and (
      cms_private.is_management()
      or (m.status='published' and (
        cms_private.reel_is_live(m.id)
        or (m.resource_type='image' and m.asset_state='ready' and (
          exists(select 1 from public.media_library parent where parent.thumbnail_id=m.id
            and cms_private.reel_is_live(parent.id))
          or exists(select 1 from public.reviews r where r.photo_id=m.id and r.photo_consent and r.status='published')
        ))
      ))
    )
  )
$$;

create function cms_private.touch()
returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now(); return new; end $$;

create function cms_private.audit()
returns trigger language plpgsql security definer set search_path='' as $$
declare a text;
declare old_status text;
declare new_status text;
begin
  if tg_op='INSERT' then a='create';
  elsif tg_op='DELETE' then a='delete';
  else
    old_status=to_jsonb(old)->>'status';
    new_status=to_jsonb(new)->>'status';
    if new_status is not distinct from old_status then a='update';
    elsif new_status='archived' then a='archive';
    elsif old_status='archived' then a='restore';
    elsif new_status='published' then a='publish';
    elsif old_status='published' then a='unpublish';
    else a='update'; end if;
  end if;
  insert into public.activity_logs(actor_id,table_name,record_id,action)
    values(auth.uid(),tg_table_name,coalesce(new.id,old.id),a);
  return null;
end $$;

create function cms_private.protect_owner()
returns trigger language plpgsql set search_path='' as $$
begin
  if (tg_op='UPDATE' and new.id <> old.id) then raise exception 'Profile ID cannot change'; end if;
  if old.role='owner' and old.active and (tg_op='DELETE' or not new.active or new.role<>'owner') then
    perform pg_advisory_xact_lock(2068717059);
    if not exists (select 1 from public.profiles where id<>old.id and active and role='owner') then
      raise exception 'At least one active owner is required';
    end if;
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
-- Statement-level transaction serialization also prevents concurrent last-owner role removals.
create function cms_private.serialize_profiles()
returns trigger language plpgsql set search_path='' as $$
begin perform pg_advisory_xact_lock(2068717059); return null; end $$;
create trigger protect_role_changes_statement before insert or update or delete on public.profiles
  for each statement execute function cms_private.serialize_profiles();
create trigger protect_last_owner before update or delete on public.profiles
  for each row execute function cms_private.protect_owner();

create function cms_private.protect_settings()
returns trigger language plpgsql set search_path='' as $$
begin
  if old.key='cms_enabled' and old.value='true'::jsonb and (tg_op='DELETE' or new.key<>old.key or new.value<>old.value) then
    raise exception 'CMS cutover cannot be undone; restore content in the CMS instead';
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
create trigger settings_cutover before update or delete on public.site_settings
  for each row execute function cms_private.protect_settings();

create function cms_private.check_media_reference()
returns trigger language plpgsql security definer set search_path='' as $$
declare target uuid;
declare expected text;
declare m public.media_library%rowtype;
begin
  if tg_table_name='media_library' then target=new.thumbnail_id; expected='image';
  elsif tg_table_name='reviews' then target=new.photo_id; expected='image';
  else target=new.media_id; expected='video'; end if;
  if target is null then return new; end if;
  select * into m from public.media_library where id=target for no key update;
  if not found or m.resource_type<>expected or m.asset_state='deleting' then
    raise exception 'Choose an existing, non-deleting %', expected;
  end if;
  return new;
end $$;
create trigger thumbnail_type before insert or update of thumbnail_id on public.media_library
  for each row execute function cms_private.check_media_reference();
create trigger homepage_media_type before insert or update on public.homepage_reels
  for each row execute function cms_private.check_media_reference();
create trigger album_media_type before insert or update on public.album_reels
  for each row execute function cms_private.check_media_reference();
create trigger review_media_type before insert or update on public.reviews
  for each row execute function cms_private.check_media_reference();

create function cms_private.lock_media_identity()
returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op='INSERT' then
    if current_user in ('anon','authenticated') then
      if new.asset_state <> 'pending' or new.status <> 'draft' or new.created_by is distinct from auth.uid()
        or new.legacy_key is not null or new.legacy_url is not null or new.legacy_creator is not null or new.legacy_thumbnail is not null
        then raise exception 'Only a new private upload reservation can be created'; end if;
    end if;
  else
    if old.id<>new.id or old.resource_type<>new.resource_type or old.public_id is distinct from new.public_id
      or (current_user in ('anon','authenticated') and (
        old.created_by is distinct from new.created_by or old.legacy_key is distinct from new.legacy_key
        or old.legacy_url is distinct from new.legacy_url or old.legacy_creator is distinct from new.legacy_creator
        or old.legacy_thumbnail is distinct from new.legacy_thumbnail
        or (old.asset_state<>new.asset_state and (
          old.asset_state<>'pending' or new.asset_state<>'ready' or
          (old.created_by is distinct from auth.uid() and not cms_private.is_management('owner'))
        ))
        or (old.asset_state<>'pending' and (old.bytes,old.version,old.format)
              is distinct from (new.bytes,new.version,new.format))
      )) then raise exception 'Media storage identity cannot change'; end if;
  end if;
  return new;
end $$;
create trigger media_immutable before insert or update on public.media_library
  for each row execute function cms_private.lock_media_identity();

create function cms_private.validate_social_settings()
returns trigger language plpgsql set search_path='' as $$
begin
  if new.key='social_links' and jsonb_typeof(new.value)='object' and exists (
    select 1 from jsonb_each(new.value) e where char_length(e.key)>80
    or jsonb_typeof(e.value)<>'string'
    or (e.value #>> '{}') !~ '^https://[^[:space:]]+$'
  ) then raise exception 'Social links must be HTTPS URLs keyed by a short label'; end if;
  return new;
end $$;
create trigger validate_social_settings before insert or update on public.site_settings
  for each row execute function cms_private.validate_social_settings();

create function cms_private.lock_legacy_review()
returns trigger language plpgsql set search_path='' as $$
begin
  if current_user in ('anon','authenticated') and
    ((tg_op='INSERT' and (new.legacy_photo is not null or new.legacy_video_url is not null or new.legacy_key is not null))
    or (tg_op='UPDATE' and (new.legacy_photo,new.legacy_video_url,new.legacy_key)
        is distinct from (old.legacy_photo,old.legacy_video_url,old.legacy_key))) then
    raise exception 'Only the migration can set original review media';
  end if;
  return new;
end $$;
create trigger lock_legacy_review before insert or update on public.reviews
  for each row execute function cms_private.lock_legacy_review();

do $$
declare t text;
begin
  foreach t in array array['profiles','media_library','homepage_reels','monthly_albums','album_reels','reviews',
      'packages','faqs','service_locations','site_settings','offers','activity_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    if t <> 'activity_logs' then
      execute format('create trigger touch_updated_at before update on public.%I for each row execute function cms_private.touch()',t);
      execute format('create trigger audit_mutations after insert or update or delete on public.%I for each row execute function cms_private.audit()',t);
      if t<>'profiles' then
        execute format('create index %I on public.%I(status,display_order,id)',t||'_status_order',t);
        execute format('grant select on public.%I to anon, authenticated',t);
        execute format('grant insert, update on public.%I to authenticated',t);
        execute format('create policy staff_read on public.%I for select to authenticated using (cms_private.is_management())',t);
        if t<>'site_settings' then
          execute format('create policy staff_insert on public.%I for insert to authenticated with check (cms_private.is_management())',t);
          execute format('create policy staff_update on public.%I for update to authenticated using (cms_private.is_management()) with check (cms_private.is_management())',t);
        end if;
      end if;
    else
      execute 'grant select on public.activity_logs to authenticated';
    end if;
  end loop;
end $$;

grant select,insert,update on public.profiles to authenticated;
create policy profiles_own_or_owner_read on public.profiles for select to authenticated
  using (id=(select auth.uid()) or (select cms_private.is_management('owner')));
create policy profiles_owner_insert on public.profiles for insert to authenticated
  with check ((select cms_private.is_management('owner')));
create policy profiles_owner_update on public.profiles for update to authenticated
  using ((select cms_private.is_management('owner'))) with check ((select cms_private.is_management('owner')));
-- Record changes through audited triggers only; owners can review history.
create policy logs_owner_read on public.activity_logs for select to authenticated
  using ((select cms_private.is_management('owner')));

create policy published_media on public.media_library for select to anon, authenticated
  using (public.can_view_media(id));
create policy published_homepage on public.homepage_reels for select to anon, authenticated
  using (status='published' and cms_private.reel_is_publishable(media_id));
create policy published_albums on public.monthly_albums for select to anon, authenticated
  using (status='published');
create policy published_placements on public.album_reels for select to anon, authenticated
  using (status='published' and cms_private.reel_is_publishable(media_id) and exists
    (select 1 from public.monthly_albums ma where ma.id=album_id and ma.status='published'));
-- Deleting a placement never deletes the shared underlying media file.
grant delete on public.homepage_reels, public.album_reels to authenticated;
create policy owner_delete_archived_homepage on public.homepage_reels for delete to authenticated
  using (status='archived' and (select cms_private.is_management('owner')));
create policy owner_delete_archived_album_reel on public.album_reels for delete to authenticated
  using (status='archived' and (select cms_private.is_management('owner')));
create policy published_reviews on public.reviews for select to anon, authenticated using (status='published');
create policy published_packages on public.packages for select to anon, authenticated using (status='published' and available);
create policy published_faqs on public.faqs for select to anon, authenticated using (status='published');
create policy published_service_locations on public.service_locations for select to anon, authenticated using (status='published');
create policy published_offers on public.offers for select to anon, authenticated using (
  status='published' and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>now()));
create policy published_settings on public.site_settings for select to anon, authenticated using (status='published');
create policy owner_insert_settings on public.site_settings for insert to authenticated with check ((select cms_private.is_management('owner')));
create policy owner_update_settings on public.site_settings for update to authenticated
  using ((select cms_private.is_management('owner'))) with check ((select cms_private.is_management('owner')));

-- Swap destinations atomically; removing a destination archives its placement.
create function public.set_reel_destinations(media_id uuid, homepage boolean, portfolio boolean, album_ids uuid[])
returns void language plpgsql set search_path='' as $$
declare v_id alias for $1;
declare v_home alias for $2;
declare v_portfolio alias for $3;
declare v_albums alias for $4;
begin
  if not cms_private.is_management() then raise exception 'Management access required' using errcode='42501'; end if;
  if v_home is null or v_portfolio is null or v_albums is null or cardinality(v_albums)>120
    or array_position(v_albums,null) is not null then raise exception 'Invalid destinations'; end if;
  perform 1 from public.media_library m where m.id=v_id and m.resource_type='video' and m.asset_state<>'deleting' for no key update;
  if not found then raise exception 'Select a video'; end if;
  update public.media_library m set portfolio=v_portfolio where m.id=v_id and m.portfolio is distinct from v_portfolio;
  if v_home then
    insert into public.homepage_reels(media_id,status,display_order)
      select m.id,'published',m.display_order from public.media_library m where m.id=v_id
      on conflict on constraint homepage_reels_media_id_key do update set status='published'
      where homepage_reels.status<>'published';
  else
    update public.homepage_reels h set status='archived' where h.media_id=v_id and h.status<>'archived';
  end if;
  insert into public.album_reels(album_id,media_id,status,display_order)
    select a.id,m.id,'published',m.display_order from public.media_library m
      cross join (select distinct unnest(v_albums) as id) a where m.id=v_id
    on conflict on constraint album_reels_album_id_media_id_key do update set status='published'
      where album_reels.status<>'published';
  update public.album_reels ar set status='archived'
    where ar.media_id=v_id and ar.album_id<>all(v_albums) and ar.status<>'archived';
end $$;

create function public.reorder_content(table_name text, ids uuid[])
returns void language plpgsql set search_path='' as $$
declare changes integer;
begin
  if not cms_private.is_management() then raise exception 'Management access required' using errcode='42501'; end if;
  if table_name is null or table_name not in ('media_library','homepage_reels','monthly_albums','album_reels','reviews',
    'packages','faqs','service_locations','offers') or ids is null or cardinality(ids)>500
    or array_position(ids,null) is not null or exists(select 1 from unnest(ids) as a(x) group by x having count(*)>1)
    then raise exception 'Invalid reorder request'; end if;
  -- Serialize changes for the same table while keeping normal field edits possible.
  perform pg_advisory_xact_lock(hashtextextended('cms-reorder:'||table_name,0));
  execute format('select count(*) from public.%I where id=any($1)',table_name) into changes using ids;
  if changes<>cardinality(ids) then raise exception 'Some items are no longer available'; end if;
  -- Preserve the occupied slots of the reordered rows. An editor can move two rows
  -- on a later page without moving them to the top or changing other categories.
  execute format('with ranks as materialized (
      select id, (row_number() over (order by display_order,id))::integer-1 as rank from public.%I
    ), slots as (
      select rank, row_number() over (order by rank) as position from ranks where id=any($1)
    ), reordered as (
      select s.id, slots.rank from unnest($1) with ordinality s(id,position)
      join slots using(position)
    ), final as (
      select ranks.id,coalesce(reordered.rank,ranks.rank) as rank from ranks left join reordered using(id)
    )
    update public.%I x set display_order=final.rank from final where x.id=final.id and x.display_order<>final.rank',
    table_name,table_name) using ids;
end $$;

-- Owner-only permanent deletion. Active placements are never detached by a media delete.
create function public.begin_media_delete(media_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.media_library%rowtype;
begin
  if not cms_private.is_management('owner') then raise exception 'Owner access required' using errcode='42501'; end if;
  select * into m from public.media_library where id=media_id for no key update;
  if not found or m.status<>'archived' then raise exception 'Archive the media before deleting it'; end if;
  if m.asset_state='pending' and m.created_at > now()-interval '65 minutes' then
    raise exception 'Wait 65 minutes after reserving a pending upload before permanently deleting it';
  end if;
  if exists(select 1 from public.homepage_reels h where h.media_id=m.id and h.status<>'archived')
    or exists(select 1 from public.album_reels ar where ar.media_id=m.id and ar.status<>'archived')
    or exists(select 1 from public.media_library t where t.thumbnail_id=m.id)
    or exists(select 1 from public.reviews r where r.photo_id=m.id)
    then raise exception 'Remove all active destinations or image references before deleting this media';
  end if;
  delete from public.homepage_reels h where h.media_id=m.id and h.status='archived';
  delete from public.album_reels ar where ar.media_id=m.id and ar.status='archived';
  if m.asset_state<>'deleting' then
    update public.media_library set asset_state='deleting' where id=m.id returning * into m;
  end if;
  return to_jsonb(m);
end $$;

create function public.finish_media_delete(media_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
  if not cms_private.is_management('owner') then raise exception 'Owner access required' using errcode='42501'; end if;
  delete from public.media_library where id=media_id and asset_state='deleting' and status='archived';
  if not found then raise exception 'Media deletion was not started'; end if;
end $$;

revoke execute on all functions in schema cms_private from public, anon, authenticated;
grant execute on function cms_private.is_management(public.cms_role) to anon, authenticated;
grant execute on function cms_private.reel_is_publishable(uuid) to anon, authenticated;
revoke execute on function public.can_view_media(uuid), public.set_reel_destinations(uuid,boolean,boolean,uuid[]),
  public.reorder_content(text,uuid[]), public.begin_media_delete(uuid), public.finish_media_delete(uuid) from public, anon, authenticated;
grant execute on function public.can_view_media(uuid) to anon, authenticated;
grant execute on function public.set_reel_destinations(uuid,boolean,boolean,uuid[]), public.reorder_content(text,uuid[]),
  public.begin_media_delete(uuid), public.finish_media_delete(uuid) to authenticated;
commit;
