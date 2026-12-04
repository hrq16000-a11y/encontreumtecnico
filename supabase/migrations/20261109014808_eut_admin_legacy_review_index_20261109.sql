
create table if not exists public.legacy_review_profiles (
  source_key text not null,
  wp_post_id bigint not null,
  wp_user_id bigint not null,
  kind text not null check (kind in ('candidate','employer')),
  slug text not null,
  title text not null,
  specialty_title text,
  location1 text,
  location2 text,
  location3 text,
  source_status text not null,
  review_status text not null default 'pending_review'
    check (review_status in ('pending_review','in_review','excluded','verified')),
  demo_candidate boolean not null default false,
  imported_at timestamptz not null default now(),
  primary key (source_key, wp_post_id)
);
create index if not exists legacy_review_profiles_kind_idx
 on public.legacy_review_profiles (kind, wp_post_id);
create index if not exists legacy_review_profiles_status_idx
 on public.legacy_review_profiles (review_status, kind);
alter table public.legacy_review_profiles enable row level security;
revoke all on table public.legacy_review_profiles from public, anon, authenticated;
grant select on table public.legacy_review_profiles to authenticated;
create policy "Admin reads legacy reviews only" on public.legacy_review_profiles
 for select to authenticated
 using ((select auth.uid()) is not null
  and (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
insert into public.legacy_review_profiles
 (source_key, wp_post_id, wp_user_id, kind, slug, title, specialty_title,
  location1, location2, location3, source_status, review_status, demo_candidate)
select d.source_key, d.wp_post_id, d.wp_user_id, d.kind, d.slug, d.title,
       left(d.specialty_title, 200), left(d.location1, 200),
       left(d.location2, 200), left(d.location3, 200),
       d.source_status, 'pending_review',
       a.wp_login ~ '^cand-dummy[0-9]+$'
from eut_migration.legacy_directory d
join eut_migration.legacy_accounts a
  on a.source_key=d.source_key and a.wp_user_id=d.wp_user_id
where d.source_key='wordpress_20261108' and d.kind in ('candidate','employer')
on conflict (source_key, wp_post_id) do nothing;
