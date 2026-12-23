create table if not exists public.eut_legacy_specialty_evidence (
  source_key text not null,
  wp_post_id bigint not null,
  taxonomy text not null check (taxonomy in ('sector','skill')),
  term_name text not null check (char_length(term_name) between 2 and 120),
  review_state text not null default 'pendente' check(review_state='pendente'),
  source_label text not null default 'WordPress taxonomy',
  imported_at timestamptz not null default now(),
  primary key (source_key,wp_post_id,taxonomy,term_name)
);
alter table public.eut_legacy_specialty_evidence enable row level security;
revoke all on table public.eut_legacy_specialty_evidence from public,anon,authenticated;
grant select on table public.eut_legacy_specialty_evidence to authenticated;
create policy "Admin reads only pending WordPress specialty evidence"
on public.eut_legacy_specialty_evidence
for select to authenticated
using (public.has_role((select auth.uid()),'admin'::public.app_role));

insert into public.eut_legacy_specialty_evidence
(source_key,wp_post_id,taxonomy,term_name)
select distinct d.source_key,d.wp_post_id,t.taxonomy,btrim(term.term_name)
from eut_migration.legacy_directory d
join public.legacy_review_profiles r on r.source_key=d.source_key and r.wp_post_id=d.wp_post_id
join eut_migration.legacy_term_relationships rel
 on rel.source_key=d.source_key and rel.wp_object_id=d.wp_post_id
join eut_migration.legacy_taxonomy t
 on t.source_key=rel.source_key and t.wp_term_taxonomy_id=rel.wp_term_taxonomy_id
join eut_migration.legacy_terms term
 on term.source_key=t.source_key and term.wp_term_id=t.wp_term_id
where d.kind='candidate' and d.source_status='publish'
 and r.kind='candidate' and r.demo_candidate=false
 and t.taxonomy in ('sector','skill')
 and char_length(btrim(term.term_name)) between 2 and 120
 and lower(btrim(term.term_name)) not in ('ti - informática','informática - ti')
on conflict do nothing;
