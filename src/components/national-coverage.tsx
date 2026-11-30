import { Link } from "@tanstack/react-router";
import { ChevronDown, Home, MapPin, MapPinned, Search, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import {
  CAPITAL_CITIES,
  PARTNER_CITIES_BY_STATE,
  PARTNER_CITY_COUNT,
  DISTINCT_COVERAGE_CITY_COUNT,
} from "@/lib/national-coverage";

const PARTNER_GROUPS = Object.entries(PARTNER_CITIES_BY_STATE)
  .sort(([ufA], [ufB]) => ufA.localeCompare(ufB));
const SEARCH_CITIES = [...new Map([
  ...CAPITAL_CITIES,
  ...PARTNER_GROUPS.flatMap(([uf, cities]) => cities.map(cidade => ({ uf, cidade }))),
].map(city => [city.uf + "|" + city.cidade, city] as const)).values()];
const UF_CODES = new Set(CAPITAL_CITIES.map(city => city.uf.toLowerCase()));
const normalize = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "")
  .toLocaleLowerCase("pt-BR");

function CitySearchLink({ cidade, uf }: { cidade: string; uf: string }) {
  return (
    <Link
      to="/tecnicos"
      search={{ especialidade: "Todas", cidade, regiao: "", uf }}
      title={"Buscar técnicos em " + cidade + " (" + uf + ")"}
      className="group inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-2 text-sm text-foreground motion-safe:transition-colors motion-safe:duration-150 hover:border-primary hover:bg-primary/5 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
      <span>{cidade}</span>
      <span className="text-xs text-muted-foreground">{uf}</span>
    </Link>
  );
}

export function NationalCoverage() {
  const [query, setQuery] = useState("");
  const searchId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const tokens = normalize(query).trim().split(/[\s,/-]+/).filter(Boolean);
  const searching = tokens.length > 0;
  const matches = SEARCH_CITIES.filter(city => tokens.every(token =>
    UF_CODES.has(token) ? city.uf.toLowerCase() === token : normalize(city.cidade).includes(token),
  ));

  return (
    <div className="mt-10 rounded-3xl border border-border bg-muted/30 p-5 shadow-soft md:p-8">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-primary">
            <Home className="h-4 w-4" aria-hidden /> Busca nacional por localidade
          </span>
          <h3 id="cobertura-nacional" className="mt-3 text-2xl font-bold text-foreground md:text-3xl">
            Busque técnicos nas capitais e em outras cidades
          </h3>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Consulte profissionais por localidade e especialidade. A disponibilidade de atendimento domiciliar
            depende dos técnicos cadastrados, dos serviços oferecidos e da confirmação direta com o profissional.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center sm:gap-3 lg:min-w-[280px]">
          {[
            { number: CAPITAL_CITIES.length, label: "capitais para busca" },
            { number: PARTNER_CITY_COUNT, label: "cidades para pesquisa" },
            { number: DISTINCT_COVERAGE_CITY_COUNT, label: "localidades para pesquisa" },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-border bg-card px-2 py-3">
              <div className="text-xl font-bold text-primary md:text-2xl">{item.number}</div>
              <div className="mt-1 text-[11px] leading-tight text-muted-foreground">{item.label}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-primary/20 bg-card p-4">
        <p className="min-w-0 flex-1 basis-64 text-sm text-foreground">
          Atende nesta ou em outra cidade? Cadastre-se como técnico e informe as regiões onde você atende.
        </p>
        <Link to="/cadastro" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground hover:underline">
          Cadastrar como técnico
        </Link>
      </div>

      <div className="mt-8 rounded-2xl border border-border bg-card p-4 sm:p-5">
        <label htmlFor={searchId} className="block text-sm font-bold text-foreground">
          Encontre uma cidade para pesquisar
        </label>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1 basis-48">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input id={searchId} ref={inputRef} type="search" value={query}
              onChange={event => setQuery(event.target.value)} maxLength={100}
              autoComplete="off" placeholder="Ex.: Curitiba, PR ou São Paulo"
              className="min-h-12 w-full rounded-xl border border-border bg-background pl-10 pr-3 text-base text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" />
          </div>
          <button type="button" disabled={!query} onClick={() => { setQuery(""); inputRef.current?.focus(); }}
            className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold text-primary hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50">
            <X className="h-4 w-4" aria-hidden="true" /> Limpar filtro
          </button>
        </div>
        <p role="status" className="mt-3 text-sm text-muted-foreground">
          {matches.length} {matches.length === 1 ? "localidade para pesquisa" : "localidades para pesquisa"}{searching ? (matches.length === 1 ? " encontrada" : " encontradas") : ""}.
          {" "}São atalhos de busca, não garantia de atendimento.
        </p>
      </div>

      {searching ? (
        <div className="mt-6">
          {matches.length > 0 ? (
            <ul aria-label="Localidades encontradas" className="flex flex-wrap gap-2">
              {matches.map(({ cidade, uf }) => (
                <li key={uf + "|" + cidade}><CitySearchLink cidade={cidade} uf={uf} /></li>
              ))}
            </ul>
          ) : (
            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-sm font-semibold text-foreground">Nenhuma localidade corresponde ao filtro.</p>
              <p className="mt-2 text-sm text-muted-foreground">O índice contém apenas as localidades listadas para pesquisa. Limpe o filtro ou consulte o diretório geral.</p>
              <Link to="/tecnicos" className="mt-3 inline-flex min-h-11 items-center font-semibold text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                Abrir busca geral de técnicos
              </Link>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="mt-8">
            <h4 className="flex items-center gap-2 text-lg font-bold text-foreground">
              <MapPinned className="h-5 w-5 text-primary" aria-hidden /> Todas as 27 capitais
            </h4>
            <p className="mt-1 text-sm text-muted-foreground">
              Selecione sua capital para pesquisar os profissionais cadastrados na região.
            </p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {CAPITAL_CITIES.map(({ uf, cidade }) => (
                <li key={uf}><CitySearchLink cidade={cidade} uf={uf} /></li>
              ))}
            </ul>
          </div>

          <div className="mt-9">
            <h4 className="text-lg font-bold text-foreground">Cidades informadas para pesquisa</h4>
            <p className="mt-1 text-sm text-muted-foreground">
              Selecione seu estado e clique na cidade para consultar os perfis públicos da região.
            </p>
            <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {PARTNER_GROUPS.map(([uf, cidades]) => (
                <details key={uf} className="group rounded-xl border border-border bg-card">
                  <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-4 font-semibold text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-sm text-primary">{uf}</span>
                    <span className="flex-1 text-sm">{cidades.length} {cidades.length === 1 ? "cidade" : "cidades"}</span>
                    <ChevronDown className="h-4 w-4 text-muted-foreground motion-safe:transition-transform motion-safe:duration-150 group-open:rotate-180" aria-hidden />
                  </summary>
                  <ul className="flex flex-wrap gap-2 border-t border-border px-3 py-4">
                    {cidades.map((cidade) => (
                      <li key={cidade}><CitySearchLink cidade={cidade} uf={uf} /></li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              Esta lista serve à pesquisa e não comprova profissionais ativos em cada município, atendimento imediato ou certificação pelo portal.
              Confirme atendimento, deslocamento e condições diretamente com o prestador antes da contratação.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
