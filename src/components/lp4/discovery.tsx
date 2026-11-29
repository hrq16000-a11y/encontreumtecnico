import { Link } from "@tanstack/react-router";
import { AirVent, ArrowRight, BookOpenText, Cctv, CircuitBoard, Laptop, MonitorCog, Palette, Printer, RadioTower, Wifi, Wrench, Zap, type LucideIcon } from "lucide-react";
import type { ActiveCategory } from "@/hooks/use-active-categories";
import type { ServiceModality } from "@/lib/service-modality-contract";
import { suggestServiceModality } from "@/lib/service-modality-contract";

/** These are editorial entry points, not another service taxonomy or demand ranking. */
export const LP4_PROBLEMS = [
  { category: "computadores", title: "Notebook não liga", description: "Meu notebook não liga." },
  { category: "redes", title: "Wi-Fi cai ou fica sem conexão", description: "Minha conexão Wi-Fi cai e fico sem internet." },
  { category: "impressoras", title: "Impressora offline", description: "Minha impressora está offline e não imprime." },
  { category: "cftv", title: "Câmera sem imagem", description: "Minha câmera de segurança está sem imagem." },
  { category: "climatizacao", title: "Ar-condicionado não gela", description: "Meu ar-condicionado não gela." },
] as const;

export type Lp4Intent =
  | { kind: "category"; category: string }
  | { kind: "symptom"; problem: string; category: string }
  | { kind: "modality"; modality: ServiceModality };

const PRIORITY = ["cftv", "computadores", "redes", "impressoras"];
const icons: Record<string, LucideIcon> = {
  cftv: Cctv, computadores: Laptop, redes: Wifi, impressoras: Printer, software: MonitorCog,
  automacao: CircuitBoard, climatizacao: AirVent, eletrica: Zap, comunicacoes: RadioTower, "design-grafico": Palette,
};

export function discoveryCategories(categories: readonly ActiveCategory[]) {
  const available = new Map(categories.map(item => [item.slug, item]));
  return [
    ...PRIORITY.flatMap(slug => available.has(slug) ? [available.get(slug)!] : []),
    ...categories.filter(item => !PRIORITY.includes(item.slug)),
  ];
}

export function Lp4Discovery({ categories, loading, error, onChoose }: {
  categories: readonly ActiveCategory[];
  loading: boolean;
  error: boolean;
  onChoose: (intent: Lp4Intent) => void;
}) {
  const ordered = discoveryCategories(categories);
  const featured = ordered.slice(0, 4);
  const more = ordered.slice(4);
  const active = new Set(ordered.map(item => item.slug));
  const problems = error ? [] : LP4_PROBLEMS.filter(item => active.has(item.category));

  return <section className="lp4-container lp4-discovery" aria-labelledby="lp4-discovery-title">
    <div className="lp4-section-heading"><div><p className="lp4-kicker"><span aria-hidden="true">02 / </span>Encontre seu caminho</p>
      <h2 id="lp4-discovery-title">Do equipamento ao profissional.</h2></div>
      <p>Você pode começar pela especialidade ou por um exemplo do problema. A cidade e os filtros escolhidos permanecem na busca.</p></div>
    <div className="lp4-discovery-layout">
      <div className="lp4-specialties" aria-labelledby="lp4-specialties-title">
        <div className="lp4-discovery-subhead"><h3 id="lp4-specialties-title">Especialidades</h3><Link to="/servicos" className="lp4-discovery-link">Catálogo completo <ArrowRight size={16} aria-hidden="true" /></Link></div>
        {loading ? <p className="lp4-discovery-state" role="status">Carregando especialidades ativas…</p>
          : error ? <p className="lp4-discovery-state" role="status">Catálogo temporariamente indisponível. Consulte a página de serviços ou tente mais tarde.</p>
          : !ordered.length ? <p className="lp4-discovery-state" role="status">Nenhuma especialidade ativa retornada pelo catálogo.</p>
          : <>
            <ul className="lp4-category-grid" aria-label="Especialidades em destaque">
              {featured.map(item => {
                const Icon = icons[item.slug] ?? Wrench;
                return <li key={item.slug}><button type="button" className="lp4-category-card" onClick={() => onChoose({kind:"category",category:item.slug})}>
                  <span className="lp4-category-icon"><Icon size={25} aria-hidden="true" /></span>
                  <strong>{item.label}</strong>
                  {item.description && <span className="lp4-category-description">{item.description}</span>}
                  <span className="lp4-category-action">Selecionar <ArrowRight size={16} aria-hidden="true" /></span>
                </button></li>;
              })}
            </ul>
            {more.length > 0 && <div className="lp4-more-specialties"><h4>Mais especialidades ativas</h4><ul>
              {more.map(item => <li key={item.slug}><button type="button" onClick={() => onChoose({kind:"category",category:item.slug})}>{item.label}<ArrowRight size={14} aria-hidden="true" /></button></li>)}
            </ul></div>}
          </>}
      </div>
      <div className="lp4-problems" aria-labelledby="lp4-problems-title">
        <div className="lp4-problem-intro"><span className="lp4-kicker">DESCUBRA PELO SINTOMA</span><h3 id="lp4-problems-title">O que aconteceu?</h3><p>Exemplos para iniciar a descrição. A orientação é inicial, não um diagnóstico ou promessa de atendimento.</p></div>
        {loading ? <p role="status" className="lp4-problem-state">Carregando categorias dos exemplos…</p>
          : !problems.length ? <p className="lp4-problem-state">Use a aba Descrever sintoma para explicar sua necessidade.</p>
          : <ul className="lp4-problem-list">
            {problems.map(item => <li key={item.category}>
              <button type="button" onClick={() => onChoose({kind:"symptom",problem:item.description,category:item.category})}>
                <span><strong>{item.title}</strong><small>{suggestServiceModality(item.category,item.description)}</small></span>
                <ArrowRight size={19} aria-hidden="true" />
              </button>
              <Link to="/servicos/$categoria" params={{categoria:item.category}} className="lp4-problem-guide"><BookOpenText size={15} aria-hidden="true" /> Guia e serviços da categoria</Link>
            </li>)}
          </ul>}
        <Link to="/guias" className="lp4-all-guides">Todos os guias técnicos <ArrowRight size={17} aria-hidden="true" /></Link>
      </div>
    </div>
  </section>;
}
