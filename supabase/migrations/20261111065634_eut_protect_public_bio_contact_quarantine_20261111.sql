
-- Encontre um Técnico: public text safety gate, reversible quarantine (2026-11-11).
-- Existing public descriptions are archived before any unsafe text is cleared.
create schema if not exists eut_profile_security;
revoke all on schema eut_profile_security from public, anon, authenticated;

create table if not exists eut_profile_security.quarantined_text (
  technician_id uuid not null references public.technicians(id) on delete restrict,
  field_name text not null check (field_name in ('bio','display_name','region','neighborhood')),
  original_value text not null,
  reason text not null default 'public_contact_disclosure',
  detected_at timestamptz not null default now(),
  primary key (technician_id, field_name)
);
alter table eut_profile_security.quarantined_text enable row level security;
revoke all on eut_profile_security.quarantined_text from public, anon, authenticated;

create or replace function eut_profile_security.is_unsafe_public_text(raw text, strict_digits boolean default false)
returns boolean language plpgsql immutable
set search_path = pg_catalog
as $body$
declare
  v text := lower(normalize(coalesce(raw,''), NFKC));
  word text;
  consecutive integer := 0;
begin
  if btrim(v) = '' then return false; end if;
  -- Bio: no digits at all, including separated over multiple lines.
  if strict_digits and v ~ '[[:digit:]]' then return true; end if;
  -- Other visible free-text: phone-like sequences even if separated by any chars.
  if not strict_digits and char_length(regexp_replace(v,'[^[:digit:]]','','g')) >= 8 then return true; end if;
  -- Contact channels, URLs, emails, handles and domains.
  if v ~ '(https?[[:space:]]*:[[:space:]]*/|www[[:space:][:punct:]]*[.]|w[[:space:][:punct:]]*w[[:space:][:punct:]]*w[[:space:][:punct:]]*[.]|wa[.]me|t[.]me|api[.]whatsapp|@[[:alnum:]_]|[[:alnum:]_-]+[[:space:]]*@[[:space:]]*[[:alnum:]_-]+|[[:alnum:]_-]+[[:space:]]*[.][[:space:]]*(com|br|net|org|info|app|site|io|me|link|tech)([^[:alpha:]]|$)|whats[[:space:]-]*app|whatsapp|wpp|zap|telegram|instagram|tiktok|facebook|telefone|celular|ligue|arroba|ponto[[:space:]]*(com|br|net)|chama[[:space:]]*(no|na)[[:space:]]*(zap|whats)|me[[:space:]]*chame)' then
     return true;
  end if;
  -- Digits written as words, split by punctuation/newlines.
  foreach word in array regexp_split_to_array(regexp_replace(v, '[^[:alpha:]]+', ' ', 'g'), '[[:space:]]+') loop
    if word in ('zero','um','uma','dois','duas','tres','três','quatro','cinco','seis','sete','oito','nove',
                'one','two','three','four','five','six','seven','eight','nine') then
      consecutive := consecutive + 1;
      if consecutive >= 5 then return true; end if;
    else
      consecutive := 0;
    end if;
  end loop;
  return false;
end $body$;
revoke all on function eut_profile_security.is_unsafe_public_text(text,boolean) from public, anon, authenticated;

-- Keep original text in an inaccessible schema for administrative review, no data loss.
insert into eut_profile_security.quarantined_text(technician_id,field_name,original_value)
select id, 'bio', bio from public.technicians
where bio is not null and eut_profile_security.is_unsafe_public_text(bio,true)
on conflict do nothing;
insert into eut_profile_security.quarantined_text(technician_id,field_name,original_value)
select id, 'display_name', display_name from public.technicians
where eut_profile_security.is_unsafe_public_text(display_name,false)
on conflict do nothing;
insert into eut_profile_security.quarantined_text(technician_id,field_name,original_value)
select id, 'region', region from public.technicians
where region is not null and eut_profile_security.is_unsafe_public_text(region,false)
on conflict do nothing;
insert into eut_profile_security.quarantined_text(technician_id,field_name,original_value)
select id, 'neighborhood', neighborhood from public.technicians
where neighborhood is not null and eut_profile_security.is_unsafe_public_text(neighborhood,false)
on conflict do nothing;

update public.technicians
set bio = case when eut_profile_security.is_unsafe_public_text(bio,true) then null else bio end,
    display_name = case when eut_profile_security.is_unsafe_public_text(display_name,false) then 'Profissional cadastrado' else display_name end,
    region = case when eut_profile_security.is_unsafe_public_text(region,false) then null else region end,
    neighborhood = case when eut_profile_security.is_unsafe_public_text(neighborhood,false) then null else neighborhood end
where eut_profile_security.is_unsafe_public_text(bio,true)
   or eut_profile_security.is_unsafe_public_text(display_name,false)
   or eut_profile_security.is_unsafe_public_text(region,false)
   or eut_profile_security.is_unsafe_public_text(neighborhood,false);

create or replace function eut_profile_security.block_unsafe_public_profile()
returns trigger language plpgsql
set search_path = pg_catalog
as $body$
begin
  if eut_profile_security.is_unsafe_public_text(new.bio,true) then
    raise exception 'Apresentação deve conter apenas texto profissional, sem números, links ou contatos'
      using errcode='23514';
  end if;
  if eut_profile_security.is_unsafe_public_text(new.display_name,false)
     or eut_profile_security.is_unsafe_public_text(new.region,false)
     or eut_profile_security.is_unsafe_public_text(new.neighborhood,false) then
    raise exception 'Dados públicos não podem conter telefones, links ou contatos'
      using errcode='23514';
  end if;
  return new;
end $body$;
revoke all on function eut_profile_security.block_unsafe_public_profile() from public, anon, authenticated;
drop trigger if exists eut_block_public_contact_disclosure on public.technicians;
create trigger eut_block_public_contact_disclosure
before insert or update of bio, display_name, region, neighborhood
on public.technicians
for each row execute function eut_profile_security.block_unsafe_public_profile();
