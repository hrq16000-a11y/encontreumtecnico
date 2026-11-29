
-- EUT single source of truth for editable specialties and verified geography.
-- The migrated WordPress rows remain unchanged; no guessed cities, categories, or services.
create table if not exists public.eut_service_categories (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  label text not null unique check (char_length(btrim(label)) between 3 and 100),
  description text not null default '' check (char_length(description)<=500),
  display_order int not null default 1000,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.eut_service_types (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  category_slug text not null references public.eut_service_categories(slug) on delete restrict,
  label text not null check (char_length(btrim(label)) between 3 and 120),
  description text not null default '' check (char_length(description)<=500),
  display_order int not null default 1000,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (category_slug,label)
);

create table if not exists public.eut_legacy_profile_management (
  source_key text not null,
  wp_post_id bigint not null,
  state_uf text check (state_uf is null or state_uf in
    ('AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG',
     'PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO')),
  municipality text check (municipality is null or (
    char_length(btrim(municipality)) between 2 and 100
    and lower(btrim(municipality)) not in
      ('brasil','brazil','a confirmar','unknown','não informado','nao informado','-'))),
  neighborhood text check (neighborhood is null or char_length(btrim(neighborhood)) between 2 and 100),
  location_status text not null default 'pendente'
    check (location_status in ('pendente','em_revisao','confirmado')),
  service_status text not null default 'pendente'
    check (service_status in ('pendente','em_revisao','confirmado')),
  record_state text not null default 'pendente'
    check (record_state in ('pendente','em_revisao','pronto_para_validacao','excluido')),
  verification_basis text not null default ''
    check (char_length(verification_basis)<=500),
  admin_notes text not null default ''
    check (char_length(admin_notes)<=800),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (source_key,wp_post_id),
  foreign key (source_key,wp_post_id)
    references public.legacy_review_profiles(source_key,wp_post_id) on delete restrict,
  check (
    location_status <> 'confirmado' or
    (state_uf is not null and municipality is not null
     and char_length(btrim(verification_basis))>=12)
  ),
  check (neighborhood is null or municipality is not null)
);

create table if not exists public.eut_legacy_profile_services (
  source_key text not null,
  wp_post_id bigint not null,
  service_slug text not null references public.eut_service_types(slug) on delete restrict,
  confirmation_status text not null default 'pendente'
    check (confirmation_status in ('pendente','confirmado')),
  evidence text not null default '' check (char_length(evidence)<=500),
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  primary key (source_key,wp_post_id,service_slug),
  foreign key (source_key,wp_post_id)
    references public.eut_legacy_profile_management(source_key,wp_post_id) on delete restrict,
  check (confirmation_status<>'confirmado' or char_length(btrim(evidence))>=12)
);

create index if not exists eut_profile_location_state_idx
  on public.eut_legacy_profile_management(location_status,service_status,record_state,state_uf);
create index if not exists eut_profile_services_status_idx
  on public.eut_legacy_profile_services(service_slug,confirmation_status);

alter table public.eut_service_categories enable row level security;
alter table public.eut_service_types enable row level security;
alter table public.eut_legacy_profile_management enable row level security;
alter table public.eut_legacy_profile_services enable row level security;

revoke all on public.eut_service_categories,public.eut_service_types,
  public.eut_legacy_profile_management,public.eut_legacy_profile_services
  from public,anon,authenticated;

grant select on public.eut_service_categories,public.eut_service_types to anon,authenticated;
grant insert,update on public.eut_service_categories,public.eut_service_types to authenticated;
grant select,insert on public.eut_legacy_profile_management,
  public.eut_legacy_profile_services to authenticated;
grant update(state_uf,municipality,neighborhood,location_status,service_status,
  record_state,verification_basis,admin_notes)
  on public.eut_legacy_profile_management to authenticated;
grant update(confirmation_status,evidence)
  on public.eut_legacy_profile_services to authenticated;

create policy "Catalog categories public active or admin"
  on public.eut_service_categories for select to anon,authenticated
  using (active or (select public.has_role((select auth.uid()),'admin'::public.app_role)));
create policy "Admin creates categories"
  on public.eut_service_categories for insert to authenticated
  with check ((select public.has_role((select auth.uid()),'admin'::public.app_role)));
create policy "Admin edits categories"
  on public.eut_service_categories for update to authenticated
  using ((select public.has_role((select auth.uid()),'admin'::public.app_role)))
  with check ((select public.has_role((select auth.uid()),'admin'::public.app_role)));

create policy "Catalog services public active or admin"
  on public.eut_service_types for select to anon,authenticated
  using (active or (select public.has_role((select auth.uid()),'admin'::public.app_role)));
create policy "Admin creates services"
  on public.eut_service_types for insert to authenticated
  with check ((select public.has_role((select auth.uid()),'admin'::public.app_role)));
create policy "Admin edits services"
  on public.eut_service_types for update to authenticated
  using ((select public.has_role((select auth.uid()),'admin'::public.app_role)))
  with check ((select public.has_role((select auth.uid()),'admin'::public.app_role)));

create policy "Admin reads historical profile management"
  on public.eut_legacy_profile_management for select to authenticated
  using ((select public.has_role((select auth.uid()),'admin'::public.app_role)));
create policy "Admin creates historical profile management"
  on public.eut_legacy_profile_management for insert to authenticated
  with check ((select public.has_role((select auth.uid()),'admin'::public.app_role)));
create policy "Admin edits historical profile management"
  on public.eut_legacy_profile_management for update to authenticated
  using ((select public.has_role((select auth.uid()),'admin'::public.app_role)))
  with check ((select public.has_role((select auth.uid()),'admin'::public.app_role)));

create policy "Admin reads historical services"
  on public.eut_legacy_profile_services for select to authenticated
  using ((select public.has_role((select auth.uid()),'admin'::public.app_role)));
create policy "Admin assigns historical services"
  on public.eut_legacy_profile_services for insert to authenticated
  with check ((select public.has_role((select auth.uid()),'admin'::public.app_role)));
create policy "Admin reviews historical services"
  on public.eut_legacy_profile_services for update to authenticated
  using ((select public.has_role((select auth.uid()),'admin'::public.app_role)))
  with check ((select public.has_role((select auth.uid()),'admin'::public.app_role)));

-- Editable starter dictionary: not attributed to any technician until verified.
insert into public.eut_service_categories(slug,label,display_order) values
 ('computadores','Computadores e notebooks',10),
 ('software','Sistemas e software',20),
 ('redes','Redes e conectividade',30),
 ('impressoras','Impressoras',40),
 ('cftv','Câmeras e segurança eletrônica',50),
 ('automacao','Automação',60),
 ('eletrica','Elétrica',70),
 ('climatizacao','Climatização',80),
 ('comunicacoes','Comunicações e telefonia',90),
 ('design-grafico','Serviços gráficos',100)
on conflict do nothing;

insert into public.eut_service_types(slug,category_slug,label,display_order) values
 ('manutencao-pc','computadores','Manutenção de computadores',10),
 ('manutencao-notebook','computadores','Manutenção de notebooks',20),
 ('montagem-pc','computadores','Montagem de computadores',30),
 ('troca-componentes','computadores','Troca de componentes',40),
 ('formatacao','software','Formatação e reinstalação de sistemas',10),
 ('instalacao-software','software','Instalação e configuração de programas',20),
 ('limpeza-virus','software','Remoção de malware',30),
 ('backup','software','Backup de dados',40),
 ('configuracao-wifi','redes','Configuração de Wi-Fi',10),
 ('rede-cabeada','redes','Cabeamento e rede local',20),
 ('configuracao-roteadores','redes','Configuração de roteadores',30),
 ('configuracao-impressoras','impressoras','Instalação e configuração de impressoras',10),
 ('manutencao-impressoras','impressoras','Manutenção de impressoras',20),
 ('instalacao-cameras','cftv','Instalação de câmeras',10),
 ('configuracao-dvr-nvr','cftv','Configuração DVR e NVR',20),
 ('alarme-monitoramento','cftv','Alarmes e monitoramento',30),
 ('automacao-residencial','automacao','Automação residencial',10),
 ('automacao-comercial','automacao','Automação comercial',20),
 ('instalacao-eletrica','eletrica','Instalações elétricas',10),
 ('reparos-eletricos','eletrica','Reparos elétricos',20),
 ('instalacao-ar-condicionado','climatizacao','Instalação de ar-condicionado',10),
 ('manutencao-ar-condicionado','climatizacao','Manutenção de ar-condicionado',20),
 ('telefonia-ip','comunicacoes','Telefonia IP e VoIP',10),
 ('interfonia','comunicacoes','Instalação e configuração de interfones',20),
 ('artes-graficas','design-grafico','Criação de artes gráficas',10)
on conflict do nothing;

-- Stage all 384 candidates. Do not copy generic "TI" into a specific service.
insert into public.eut_legacy_profile_management(source_key,wp_post_id,record_state)
select source_key,wp_post_id,case when demo_candidate then 'excluido' else 'pendente' end
from public.legacy_review_profiles where kind='candidate'
on conflict do nothing;
