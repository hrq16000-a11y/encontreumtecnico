create table if not exists public.eut_legacy_url_routes (
  kind text not null check (kind in ('candidate','employer')),
  slug text not null check (length(slug) between 1 and 220),
  source_key text not null,
  wp_post_id bigint not null,
  display_name text,
  status text not null default 'em_validacao' check (status='em_validacao'),
  created_at timestamptz not null default now(),
  primary key(kind,slug),
  unique(source_key,wp_post_id),
  check (display_name is null or (char_length(display_name) between 3 and 80 and display_name !~* '@' and display_name !~ '[0-9]{8}'))
);
alter table public.eut_legacy_url_routes enable row level security;
revoke all on public.eut_legacy_url_routes from public,anon,authenticated;
grant select on public.eut_legacy_url_routes to anon,authenticated;
create policy "Read only published historical paths"
on public.eut_legacy_url_routes for select to anon,authenticated
using (status='em_validacao');
insert into public.eut_legacy_url_routes
 (kind,slug,source_key,wp_post_id,display_name)
select r.kind,r.slug,r.source_key,r.wp_post_id,
  case
    when char_length(btrim(coalesce(a.display_name,r.title))) between 3 and 80
      and btrim(coalesce(a.display_name,r.title)) !~* '@'
      and btrim(coalesce(a.display_name,r.title)) !~ '[0-9]{8}'
    then btrim(coalesce(a.display_name,r.title))
    else null
  end
from public.legacy_review_profiles r
left join public.legacy_public_archive a
  on a.source_key=r.source_key and a.wp_post_id=r.wp_post_id
where r.source_status='publish'
  and r.kind in ('candidate','employer')
  and (r.kind <> 'candidate' or not r.demo_candidate)
on conflict(kind,slug) do nothing;
