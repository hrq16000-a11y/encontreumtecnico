insert into storage.buckets
  (id,name,public,file_size_limit,allowed_mime_types)
values
  ('eut-legacy-media','eut-legacy-media',false,10485760,
   array['image/jpeg','image/png','image/webp','image/gif']::text[])
on conflict (id) do nothing;

create table if not exists eut_migration.media_transfer_queue (
 source_key text not null,
 wp_post_id bigint not null,
 file_path text not null check (file_path !~ '(^/|\.\.)'),
 target_bucket text not null default 'eut-legacy-media',
 target_object text not null,
 transfer_state text not null check (transfer_state in
  ('pendente_analise','ignorado_placeholder','revisar_formato','transferido','falha')),
 transferred_at timestamptz,
 verified_sha256 text,
 bytes integer,
 last_error text,
 prepared_at timestamptz not null default now(),
 primary key (source_key,wp_post_id),
 unique(target_bucket,target_object),
 foreign key (source_key,wp_post_id)
  references eut_migration.legacy_media(source_key,wp_post_id)
);
alter table eut_migration.media_transfer_queue enable row level security;
revoke all on eut_migration.media_transfer_queue from public,anon,authenticated;

insert into eut_migration.media_transfer_queue
 (source_key,wp_post_id,file_path,target_object,transfer_state)
select source_key,wp_post_id,file_path,
 'wordpress/'||wp_post_id::text||lower(substring(file_path from '[.][^.]+$')),
 case
   when file_path ilike '%placeholder%' then 'ignorado_placeholder'
   when lower(file_path) ~ '[.](jpg|jpeg|png|gif|webp)$' then 'pendente_analise'
   else 'revisar_formato'
 end
from eut_migration.legacy_media
where file_path is not null
 and file_path !~ '(^/|\.\.)'
on conflict (source_key,wp_post_id) do nothing;
