
-- Recover sector taxonomy from WordPress without inventing specialties.
-- Existing specialty_title is preserved. Review visibility remains admin-only.
alter table public.legacy_review_profiles
  add column if not exists wp_sector_tags text[] not null default '{}'::text[];

with wp_sectors as (
  select rel.source_key, rel.wp_object_id as wp_post_id,
         array_agg(distinct t.term_name order by t.term_name) as tags
  from eut_migration.legacy_term_relationships rel
  join eut_migration.legacy_taxonomy taxonomy
    on taxonomy.source_key=rel.source_key
   and taxonomy.wp_term_taxonomy_id=rel.wp_term_taxonomy_id
   and taxonomy.taxonomy='sector'
  join eut_migration.legacy_terms t
    on t.source_key=taxonomy.source_key
   and t.wp_term_id=taxonomy.wp_term_id
  where rel.source_key='wordpress_20261108'
  group by rel.source_key,rel.wp_object_id
)
update public.legacy_review_profiles d
set wp_sector_tags=coalesce(s.tags,'{}'::text[])
from wp_sectors s
where d.source_key=s.source_key
  and d.wp_post_id=s.wp_post_id
  and d.kind='candidate'
  and not d.demo_candidate
  and d.wp_sector_tags is distinct from s.tags;

create index if not exists legacy_review_wp_sector_tags_gin
on public.legacy_review_profiles using gin (wp_sector_tags);
