
-- Non-destructive classification of historical profiles for administrative review.
-- Source location1/location2 often contain COUNTRY ONLY: never interpret as a city.
alter table public.legacy_review_profiles
  add column if not exists locality_quality text not null default 'not_evaluated',
  add column if not exists specialty_present boolean not null default false;

-- No migration claim or public approval is changed.
update public.legacy_review_profiles
set locality_quality =
  case
    when kind <> 'candidate' then 'not_applicable'
    when demo_candidate then 'demo_excluded'
    when nullif(btrim(location3),'') is not null then 'city_unverified'
    when lower(coalesce(nullif(btrim(location1),''),nullif(btrim(location2),''),'')) in ('brasil','brazil') then 'country_only'
    when nullif(btrim(location1),'') is null
      and nullif(btrim(location2),'') is null
      and nullif(btrim(location3),'') is null then 'missing'
    else 'locality_unverified'
  end,
  specialty_present = (nullif(btrim(specialty_title),'') is not null)
where source_key = 'wordpress_20261108';

create index if not exists legacy_review_quality_idx
  on public.legacy_review_profiles(kind,demo_candidate,locality_quality,wp_post_id);

-- Preserve existing admin-only SELECT RLS; do not GRANT anything new.
