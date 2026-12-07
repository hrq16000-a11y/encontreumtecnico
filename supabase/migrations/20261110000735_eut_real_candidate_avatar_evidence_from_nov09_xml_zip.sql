create table if not exists eut_migration.legacy_profile_media_evidence (
  source_key text not null,
  wp_post_id bigint not null,
  wp_user_id bigint not null,
  source_relative_path text not null check (
    source_relative_path ~ '^jobsearch-candidates/[a-zA-Z0-9]+/[0-9]{4}/[0-9]{2}/profile-img[.]png$'),
  file_size_bytes integer not null check (file_size_bytes > 0),
  match_method text not null default 'wp_profile_avatar_url_zip_exact',
  transfer_state text not null default 'pending_upload' check
    (transfer_state in ('pending_upload','uploaded_private','ready_for_publication','rejected')),
  storage_bucket text not null default 'eut-legacy-media',
  storage_path text,
  created_at timestamptz not null default now(),
  primary key(source_key,wp_post_id),
  foreign key(source_key,wp_post_id)
    references eut_migration.legacy_directory(source_key,wp_post_id)
);
alter table eut_migration.legacy_profile_media_evidence enable row level security;
revoke all on eut_migration.legacy_profile_media_evidence from public,anon,authenticated;
create index if not exists eut_media_evidence_wp_user_idx
 on eut_migration.legacy_profile_media_evidence(source_key,wp_user_id);
insert into eut_migration.legacy_profile_media_evidence
(source_key,wp_post_id,wp_user_id,source_relative_path,file_size_bytes)
select d.source_key,v.wp_post_id,v.wp_user_id,v.relative_path,v.bytes
from (values
(530,145,'jobsearch-candidates/6796896f3d76b/2025/01/profile-img.png',100821),
(603,218,'jobsearch-candidates/67945f989f6d4/2025/01/profile-img.png',121416),
(3045,788,'jobsearch-candidates/67abf06c5e6af/2025/02/profile-img.png',87382),
(3061,792,'jobsearch-candidates/691b40bba8c18/2025/11/profile-img.png',113841),
(3105,806,'jobsearch-candidates/67cf867de7e6a/2025/03/profile-img.png',13253),
(3274,859,'jobsearch-candidates/68373c1d0f0df/2025/05/profile-img.png',69322),
(3375,889,'jobsearch-candidates/688810ed9cdee/2025/07/profile-img.png',116086),
(3452,902,'jobsearch-candidates/68ded56d3fee2/2025/10/profile-img.png',79198),
(4063,1023,'jobsearch-candidates/6a5ad2c2d50b5/2026/07/profile-img.png',113670),
(4123,1033,'jobsearch-candidates/6a994d3b7fe3e/2026/09/profile-img.png',116953),
(4172,1041,'jobsearch-candidates/6ab086a6aa660/2026/09/profile-img.png',151856),
(4330,1063,'jobsearch-candidates/6ae7e554864fc/2026/11/profile-img.png',122557),
(4333,1064,'jobsearch-candidates/6ae7eb012f798/2026/11/profile-img.png',20952),
(4340,1066,'jobsearch-candidates/6ae8742402ad0/2026/11/profile-img.png',139232),
(4357,1071,'jobsearch-candidates/6aecee23e991b/2026/11/profile-img.png',167075),
(4388,1079,'jobsearch-candidates/6aeceda6f0a6f/2026/11/profile-img.png',130468),
(4402,1083,'jobsearch-candidates/6aed2f5792be8/2026/11/profile-img.png',141997)
) as v(wp_post_id,wp_user_id,relative_path,bytes)
join eut_migration.legacy_directory d
 on d.wp_post_id=v.wp_post_id
 and d.wp_user_id=v.wp_user_id
 and d.kind='candidate'
on conflict(source_key,wp_post_id) do nothing;
