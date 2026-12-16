
create table if not exists eut_migration.group_ddd_coverage(
  ddd text primary key check(ddd ~ '^[1-9][0-9]$'),
  pending_validation integer not null check(pending_validation>=0),
  possible_existing integer not null check(possible_existing>=0),
  total_contacts integer generated always as (pending_validation+possible_existing) stored,
  source_key text not null default 'group_contacts_reconciled_20261107'
    check(source_key='group_contacts_reconciled_20261107'),
  is_verified boolean not null default false check(is_verified=false),
  imported_at timestamptz not null default now(),
  check (pending_validation+possible_existing>0)
);
alter table eut_migration.group_ddd_coverage enable row level security;
revoke all on eut_migration.group_ddd_coverage from public,anon,authenticated;
insert into eut_migration.group_ddd_coverage(ddd,pending_validation,possible_existing)
values
('11',32,4),
('12',8,0),
('13',3,0),
('14',4,0),
('16',1,0),
('19',5,2),
('21',7,1),
('22',2,0),
('27',5,1),
('31',3,0),
('32',1,0),
('33',1,0),
('34',1,0),
('37',1,0),
('41',6,0),
('43',1,0),
('45',1,0),
('51',0,1),
('61',3,2),
('62',1,0),
('67',0,1),
('68',1,0),
('71',4,0),
('73',1,0),
('75',1,0),
('77',2,0),
('79',1,0),
('81',5,2),
('82',3,0),
('83',1,0),
('84',1,0),
('85',0,1),
('86',0,1),
('87',1,0),
('88',2,0),
('91',1,0),
('92',3,0),
('94',1,1),
('97',1,0),
('98',1,0)
on conflict(ddd) do nothing;
