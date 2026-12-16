
-- Public *historical archive*, not active technician registry.
-- Copies only names/categories from posts already published publicly on WordPress.
-- The active public.technicians table remains approval-gated and untouched.
create table if not exists public.legacy_public_archive (
  source_key text not null default 'wordpress_20261108'
    check (source_key='wordpress_20261108'),
  wp_post_id bigint not null check(wp_post_id>0),
  display_name text not null check(length(btrim(display_name)) between 3 and 80),
  sector_tags text[] not null default '{}'::text[]
    check(cardinality(sector_tags)>0),
  country_label text not null default 'Brasil' check(country_label='Brasil'),
  validation_status text not null default 'em_validacao' check(validation_status='em_validacao'),
  contact_enabled boolean not null default false check(contact_enabled=false),
  city_confirmed boolean not null default false check(city_confirmed=false),
  primary key(source_key,wp_post_id)
);
alter table public.legacy_public_archive enable row level security;
revoke all on public.legacy_public_archive from public,anon,authenticated;
grant select on public.legacy_public_archive to anon,authenticated;
drop policy if exists "Published WordPress archive read-only" on public.legacy_public_archive;
create policy "Published WordPress archive read-only"
on public.legacy_public_archive for select to anon,authenticated
using(validation_status='em_validacao' and not contact_enabled and not city_confirmed);

insert into public.legacy_public_archive
  (source_key,wp_post_id,display_name,sector_tags)
select d.source_key,d.wp_post_id,btrim(d.title),d.wp_sector_tags
from public.legacy_review_profiles d
where d.source_key='wordpress_20261108'
  and d.kind='candidate'
  and d.source_status='publish'
  and not d.demo_candidate
  and d.review_status='pending_review'
  and d.locality_quality='country_only'
  and cardinality(d.wp_sector_tags)>0
  and length(btrim(d.title)) between 3 and 80
  and d.title !~* '([a-z0-9_.+-]+@[a-z0-9.-]+\.[a-z]{2,}|https?://|www\.|wa\.me|whatsapp)'
  and d.title !~ '([0-9][^0-9]{0,3}){8,}'
on conflict(source_key,wp_post_id) do nothing;
