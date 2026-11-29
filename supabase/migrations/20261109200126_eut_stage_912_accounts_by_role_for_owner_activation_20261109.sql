create table if not exists eut_migration.account_activation_queue (
  source_key text not null,
  wp_user_id bigint not null,
  intended_type text not null check (intended_type in ('tecnico','cliente','admin_manual')),
  directory_profiles integer not null default 0 check (directory_profiles >= 0),
  state text not null default 'aguardando_titular' check (state in ('aguardando_titular','vinculada','revisao_manual')),
  linked_auth_user_id uuid references auth.users(id) on delete set null,
  linked_at timestamptz,
  prepared_at timestamptz not null default now(),
  primary key(source_key,wp_user_id),
  constraint activation_legacy_account_fk foreign key(source_key,wp_user_id)
    references eut_migration.legacy_accounts(source_key,wp_user_id)
);
create unique index if not exists activation_one_legacy_per_auth
  on eut_migration.account_activation_queue(linked_auth_user_id)
  where linked_auth_user_id is not null;
alter table eut_migration.account_activation_queue enable row level security;
revoke all on eut_migration.account_activation_queue from public, anon, authenticated;

insert into eut_migration.account_activation_queue
 (source_key,wp_user_id,intended_type,directory_profiles,state)
select a.source_key, a.wp_user_id,
  case
    when 'administrator'=any(a.roles) then 'admin_manual'
    when a.roles && array['wp_job_board_pro_candidate','jobsearch_candidate']::text[] then 'tecnico'
    when 'jobsearch_employer'=any(a.roles) then 'cliente'
    else 'admin_manual'
  end,
  (select count(*)::int from eut_migration.legacy_directory d
   where d.source_key=a.source_key and d.wp_user_id=a.wp_user_id),
  case when 'administrator'=any(a.roles) then 'revisao_manual' else 'aguardando_titular' end
from eut_migration.legacy_accounts a
on conflict(source_key,wp_user_id) do update
set intended_type=excluded.intended_type,
    directory_profiles=excluded.directory_profiles
where eut_migration.account_activation_queue.state <> 'vinculada';
