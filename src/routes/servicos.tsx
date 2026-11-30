import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { PageShell } from "../components/page-placeholder";
import { SponsoredPublicSlot } from "@/components/sponsored-public-slot";
import { useId, useRef, useState } from "react";
import { getEnrichedServiceCategory } from "@/lib/service-catalog";
import { normalizeChoice } from "@/lib/searchable-options";
import type { PublicServiceCategory, PublicServiceType } from "@/lib/public-service-catalog.functions";
import { AirVent, ArrowUpRight, BookOpen, Cctv, CircuitBoard, Laptop, MonitorCog, Palette, Printer, RadioTower, Search, X, Wifi, Wrench, Zap, type LucideIcon } from "lucide-react";
import { getPublicServiceCategories } from "@/lib/public-service-catalog.functions";

export const Route = createFileRoute("/servicos")({
  loader: () => getPublicServiceCategories(),
  // Child category routes own their metadata: do not emit a second /servicos canonical.
  head: ({ matches }) => matches.some(match => match.pathname.startsWith("/servicos/")) ? {} : ({
    meta: [
      { title: "Serviços e especialidades técnicas — Encontre um Técnico" },
      { name: "description", content: "Explore as categorias de serviços técnicos disponíveis e filtre profissionais por especialidade, cidade e região. Contatos privados continuam protegidos." },
      { property: "og:title", content: "Serviços e especialidades — Encontre um Técnico" },
      { property: "og:description", content: "Encontre profissionais cadastrados por tipo de serviço e confira suas regiões de atendimento declaradas." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.encontreumtecnico.com.br/servicos" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://www.encontreumtecnico.com.br/servicos" }],
  }),
  component: ServicesPage,
});

function ServicesPage() {
  const isCategoryDetail = useRouterState({ select: state => state.location.pathname.startsWith("/servicos/") });
  const { categories, services, unavailable, servicesUnavailable } = Route.useLoaderData();
  // TanStack file route /servicos is the parent of /servicos/$categoria.
  // It must render the nested Outlet or the child can only contribute metadata.
  if (isCategoryDetail) return <Outlet />;
  return (
    <PageShell>
      <section className="mx-auto max-w-6xl px-4 py-10">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Serviços e especialidades técnicas</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Escolha uma categoria para abrir a busca já filtrada. Confira os serviços e cidades declarados pelos profissionais;
          a plataforma não certifica a habilitação técnica nem garante disponibilidade.
        </p>
        <SponsoredPublicSlot slotKey="services.content_1" routePath="/servicos" />
        {unavailable ? (
          <p role="status" className="mt-6 rounded-xl border border-border bg-muted/30 p-5 text-sm text-muted-foreground">
            O catálogo de categorias está temporariamente indisponível. Você ainda pode consultar os técnicos publicados.
          </p>
        ) : categories.length === 0 ? (
          <p role="status" className="mt-6 rounded-xl border border-border bg-muted/30 p-5 text-sm text-muted-foreground">
            Nenhuma categoria está habilitada no momento.
          </p>
        ) : null}
        {!unavailable && servicesUnavailable && (
          <p role="status" className="mt-4 text-sm text-muted-foreground">
            Os serviços específicos não estão disponíveis neste momento; as categorias seguem acessíveis.
          </p>
        )}
        {!unavailable && <ServiceCatalogDiscovery categories={categories} services={services} servicesUnavailable={servicesUnavailable} />}
        <section aria-labelledby="orientacoes-servicos" className="mt-10 rounded-2xl border border-border bg-muted/30 p-6 sm:p-8">
          <h2 id="orientacoes-servicos" className="text-xl font-bold text-foreground">Como encontrar o profissional adequado</h2>
          <ol className="mt-4 grid gap-5 text-sm leading-6 text-muted-foreground md:grid-cols-3">
            <li><strong className="block text-foreground">1. Escolha a especialidade</strong>O filtro apresenta apenas os profissionais que informaram atuar naquela categoria.</li>
            <li><strong className="block text-foreground">2. Confira a cidade</strong>Revise a região de atendimento declarada e os serviços específicos do perfil, sem presumir disponibilidade.</li>
            <li><strong className="block text-foreground">3. Explique a necessidade</strong>Descreva equipamento, problema e urgência pelo atendimento guiado. O telefone do técnico permanece privado.</li>
          </ol>
          <p className="mt-5 text-xs text-muted-foreground">
            O cadastro é livre e gratuito para profissionais. A publicação do perfil não significa certificação ou avaliação técnica.
          </p>
        </section>
        <aside className="mt-8 rounded-2xl border border-primary/20 bg-primary/5 p-6">
          <h2 className="text-lg font-bold text-foreground">Antes de solicitar um atendimento</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Algumas especialidades incluem orientações detalhadas; todas as categorias habilitadas pelo painel
            levam à busca de profissionais. Consulte também os guias para assuntos técnicos frequentes.
          </p>
          <Link to="/guias" className="mt-4 inline-flex min-h-11 items-center text-sm font-bold text-primary hover:underline">
            Navegar pelos assuntos das especialidades →
          </Link>
        </aside>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Não sabe qual especialidade escolher?{" "}
          <Link to="/tecnicos" search={{ especialidade: "Todas", cidade: "", regiao: "" }}
            className="font-semibold text-primary underline-offset-4 hover:underline">
            Veja todos os perfis publicados
          </Link>.
        </p>
      </section>
<p className="mx-auto my-5 w-full max-w-6xl px-4 text-sm leading-7 text-muted-foreground">Depois de identificar o serviço, consulte a <a href="/cobertura" className="font-semibold text-primary underline underline-offset-2">rede de técnicos por município</a>. Ao pedir orçamento, diga qual equipamento precisa de atenção e se a falha acontece sempre ou apenas em determinadas condições.</p>
    </PageShell>
  );
}

const SERVICE_ICONS = {
  climatizacao: AirVent,
  automacao: CircuitBoard,
  cftv: Cctv,
  computadores: Laptop,
  comunicacoes: RadioTower,
  eletrica: Zap,
  "design-grafico": Palette,
  impressoras: Printer,
  redes: Wifi,
  software: MonitorCog,
} satisfies Record<string, LucideIcon>;

function ServiceIcon({ slug }: { slug: string }) {
  const Icon = SERVICE_ICONS[slug as keyof typeof SERVICE_ICONS] ?? Wrench;
  return <Icon className="h-6 w-6" aria-hidden="true" />;
}



type Props = {
  categories: readonly PublicServiceCategory[];
  services: readonly PublicServiceType[];
  servicesUnavailable: boolean;
};

/** Local discovery of the active catalogue returned by the existing loader.
 * No inferred services, network requests, automatic selection or persisted query.
 */
export function ServiceCatalogDiscovery({ categories, services, servicesUnavailable }: Props) {
  const [query, setQuery] = useState("");
  const searchId = useId();
  const input = useRef<HTMLInputElement>(null);
  const tokens = normalizeChoice(query).split(" ").filter(Boolean);
  const searching = tokens.length > 0;
  const byCategory = new Map<string, PublicServiceType[]>();
  if (!servicesUnavailable) {
    for (const service of services) {
      const group = byCategory.get(service.category_slug);
      if (group) group.push(service);
      else byCategory.set(service.category_slug, [service]);
    }
  }
  const matches = categories.flatMap(category => {
    const corpus = normalizeChoice(category.label + " " + category.slug);
    const group = byCategory.get(category.slug) ?? [];
    const categoryMatches = tokens.every(token => corpus.includes(token));
    const items = categoryMatches ? group : group.filter(service => {
      const text = corpus + " " + normalizeChoice(service.label + " " + service.slug);
      return tokens.every(token => text.includes(token));
    });
    return categoryMatches || items.length > 0 ? [{ category, items }] : [];
  });
  const serviceCount = matches.reduce((total, match) => total + match.items.length, 0);

  if (categories.length === 0) return null;
  return (
    <>
      <div className="mt-6 rounded-2xl border border-border bg-card p-4 sm:p-5">
        <label htmlFor={searchId} className="block text-base font-bold text-foreground">Encontre uma especialidade ou serviço</label>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1 basis-48">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input id={searchId} ref={input} type="search" value={query}
              onChange={event => setQuery(event.target.value)} maxLength={100}
              autoComplete="off" placeholder="Ex.: Wi-Fi, manutenção, elétrica"
              className="min-h-12 w-full rounded-xl border border-border bg-background pl-10 pr-3 text-base text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" />
          </div>
          <button type="button" disabled={!query} onClick={() => { setQuery(""); input.current?.focus(); }}
            className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold text-primary hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50">
            <X className="h-4 w-4 shrink-0" aria-hidden="true" /> Limpar filtro
          </button>
        </div>
        <p role="status" className="mt-3 text-sm text-muted-foreground">
          {matches.length} {matches.length === 1 ? "especialidade" : "especialidades"}{!servicesUnavailable && (
            <> · {serviceCount} {serviceCount === 1 ? "serviço específico" : "serviços específicos"}</>
          )}{searching ? " correspondentes ao filtro." : " no catálogo."} Não indica disponibilidade de profissionais.
        </p>
      </div>
      {matches.length === 0 ? (
        <div className="mt-6 rounded-xl border border-border bg-card p-5">
          <p className="font-semibold text-foreground">Nenhuma especialidade ou serviço corresponde ao filtro.</p>
          <p className="mt-2 text-sm text-muted-foreground">O filtro pesquisa os nomes e identificadores do catálogo atual. Limpe a pesquisa ou consulte os perfis publicados.</p>
          <Link to="/tecnicos" className="mt-3 inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            Abrir busca geral de técnicos
          </Link>
        </div>
      ) : (
        <ul aria-label="Especialidades do catálogo" className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {matches.map(({ category: service, items }) => (
            <li key={service.slug} className="group flex min-w-0 flex-col rounded-2xl border border-border bg-card p-5 shadow-sm motion-safe:transition-colors motion-safe:duration-150 focus-within:border-primary/40 hover:border-primary/40">
              <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary motion-safe:transition-colors motion-safe:duration-150 group-hover:bg-primary group-hover:text-primary-foreground"><ServiceIcon slug={service.slug} /></span>
              <h2 className="min-w-0 [overflow-wrap:anywhere] font-semibold text-card-foreground">{service.label}</h2>
              <p className="mt-2 min-w-0 flex-1 [overflow-wrap:anywhere] text-sm leading-6 text-muted-foreground">{service.description}</p>
              {items.length > 0 && (
                <div className="mt-4 border-t border-border pt-3">
                  <h3 className="text-xs font-semibold text-muted-foreground">Serviços específicos disponíveis</h3>
                  <ul className="mt-2 flex min-w-0 flex-wrap gap-2" aria-label={`Serviços de ${service.label}`}>
                    {items.map((item) => (
                      <li key={item.slug} className="min-w-0 max-w-full">
                        <Link
                          to="/tecnicos"
                          search={{ especialidade: service.slug, servico: item.slug, cidade: "", regiao: "" }}
                          title={item.description || undefined}
                          className="inline-flex min-h-11 min-w-0 max-w-full items-center rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs font-semibold text-primary hover:border-primary/50 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span className="min-w-0 [overflow-wrap:anywhere]">{item.label}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {getEnrichedServiceCategory(service.slug) ? (
                <Link
                  to="/servicos/$categoria" params={{ categoria: service.slug }}
                  className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" /> Ver especialidade, profissionais e orientações <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Link>
              ) : (
                <Link
                  to="/tecnicos"
                  search={{ especialidade: service.slug, cidade: "", regiao: "" }}
                  className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <Search className="h-4 w-4 shrink-0" aria-hidden="true" /> Encontrar técnicos desta especialidade <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
