import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, MapPin } from "lucide-react";
import type { ActiveCategory } from "@/hooks/use-active-categories";
import { getHomeRegionalCounts } from "@/lib/home-regional-counts.functions";
import { BRAZIL_STATES, serviceSlug } from "@/lib/service-taxonomy";
import { clearDirectoryTriageHandoff } from "@/lib/triage-draft";

const REGIONS = ["Norte", "Nordeste", "Centro-Oeste", "Sudeste", "Sul"];

export function HomeRegionalCounts({ city, uf, categories }: {
  city: string; uf: string; categories: readonly ActiveCategory[];
}) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") { setVisible(true); return; }
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: "180px 0px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  const slug = serviceSlug(city);
  const hasArea = Boolean(slug && slug.length <= 75 && BRAZIL_STATES.some(code => code === uf));
  const { data, isFetching, isError } = useQuery({
    queryKey: ["eut", "home", "regional-counts", uf, slug],
    queryFn: () => getHomeRegionalCounts({ data: { uf, city: slug } }),
    enabled: visible && hasArea,
    retry: false,
    staleTime: 0,
  });
  const counts = (data?.categories ?? []).flatMap(({slug, count}) => {
    const category = categories.find(item => item.slug === slug);
    return category ? [{ ...category, count }] : [];
  }).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "pt-BR"));

  return <section ref={ref} aria-labelledby="home-cobertura" className="border-t border-white/10 bg-brand-navy px-4 py-8 text-brand-navy-foreground">
    <div className="mx-auto max-w-6xl">
      <h2 id="home-cobertura" className="flex items-center gap-2 text-lg font-bold"><MapPin className="h-5 w-5 text-brand-glow" aria-hidden="true" /> Cobertura regional</h2>
      <p className="mt-2 text-sm text-white/80">Consulte os municípios e as regiões com perfis públicos. Confirme a área de atendimento com cada técnico.</p>
      {hasArea && visible && <div aria-live="polite" className="mt-4 rounded-xl border border-white/20 bg-white/5 p-4">
        {isFetching ? <p className="text-sm">Consultando perfis publicados…</p> : isError ? <p className="text-sm">Contagem temporariamente indisponível. Consulte o diretório.</p> : data ? <>
          <p className="text-sm font-semibold">{data.total} {data.total === 1 ? "perfil publicado" : "perfis publicados"} com cidade-base em {data.city}/{data.uf}</p>
          {counts.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">
            {counts.map(category => <li key={category.slug}>
              <Link to="/tecnicos" search={{ especialidade: category.slug, cidade: data.city, uf: data.uf, regiao: "", prioridade: "" }} onClick={clearDirectoryTriageHandoff}
                className="inline-flex min-h-11 items-center rounded-full border border-white/25 px-3 text-sm text-white hover:border-brand-glow focus-visible:ring-2 focus-visible:ring-white">{category.count} · {category.label}</Link>
            </li>)}
          </ul>}
          <p className="mt-2 text-xs text-white/75">Um perfil pode declarar mais de uma especialidade. Cidade-base não garante disponibilidade ou deslocamento.</p>
        </> : <p className="text-sm">Ainda não há contagem pública confirmada para esta localidade.</p>}
      </div>}
      <nav aria-label="Regiões do Brasil" className="mt-4 flex flex-wrap gap-2">
        {REGIONS.map(region => <Link key={region} to="/tecnicos" search={{ especialidade: "Todas", cidade: "", regiao: region, prioridade: "" }} onClick={clearDirectoryTriageHandoff}
          className="inline-flex min-h-11 items-center rounded-lg border border-white/20 px-3 text-sm font-semibold text-white/90 hover:border-brand-glow focus-visible:ring-2 focus-visible:ring-white">{region}</Link>)}
      </nav>
      <Link to="/cobertura" className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-glow underline underline-offset-4">Ver cobertura por município <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
    </div>
  </section>;
}
