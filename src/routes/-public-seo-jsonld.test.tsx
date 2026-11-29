import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { auditJsonLdDocument } from "../../scripts/eut-jsonld-audit.mjs";
import { SERVICE_CATEGORIES, getEnrichedServiceCategory } from "@/lib/service-catalog";
import { SITE } from "@/lib/public-sitemap";

// No backend/authentication: execute the real route head functions with synthetic
// eligible loader data, just as the existing public-seo-routes tests do.
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (config: unknown) => config,
  notFound: vi.fn(),
  redirect: vi.fn(),
  Link: () => null,
}));
vi.mock("@/lib/public-seo-graph.functions", () => ({
  getSeoCity: vi.fn(), getSeoCategory: vi.fn(), getSeoProfileLinks: vi.fn(),
}));
vi.mock("@/lib/technicians.functions", () => ({
  listApprovedTechnicians: vi.fn(), getApprovedTechnician: vi.fn(),
}));
vi.mock("@/components/page-placeholder", () => ({ PageShell: () => null }));
vi.mock("@/components/public-seo-discovery", () => ({ PublicSeoDirectory: () => null }));
vi.mock("@/components/public-technician-profile", () => ({ PublicTechnicianProfile: () => null }));
vi.mock("@/components/public-service-logistics", () => ({ PublicServiceLogistics: () => null }));
vi.mock("@/components/service-request-editorial", () => ({ ServiceRequestEditorial: () => null }));
vi.mock("@/components/adsense-public-unit", () => ({ AdSensePublicUnit: () => null }));
vi.mock("@/components/guide-section-visual", () => ({ GuideSectionVisual: () => null }));
vi.mock("@/components/guide-lead-callout", () => ({
  GuideInlineHelpButton: () => null, GuideLeadCallout: () => null,
}));
import { Route as ServiceRoute } from "./servicos.$categoria";
import { Route as CityRoute } from "./cidades.$uf.$cidade";
import { Route as CategoryRoute } from "./categorias.$categoria";
import { Route as ProfileRoute } from "./tecnicos.$tecnicoId";
import { GuideFrequentlyAskedQuestions } from "@/components/guide-reading-tools";

type Head = {
  meta: Array<Record<string, unknown>>;
  links: Array<{ rel: string; href: string }>;
};
function head(route: unknown, input: { params?: Record<string, string>; loaderData?: unknown }): Head {
  return (route as { head: (value: typeof input) => Head }).head(input);
}
function documentFor(headResult: Head, html = "") {
  const document = new DOMParser().parseFromString(html, "text/html");
  for (const item of headResult.meta) {
    if (!Object.hasOwn(item, "script:ld+json")) continue;
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.textContent = JSON.stringify(item["script:ld+json"]);
    document.head.append(script);
  }
  return document;
}
const brochure = ["CollectionPage", "Article", "FAQPage", "BreadcrumbList"];

describe("R22 — auditoria de JSON-LD das rotas públicas (head real, dados sintéticos)", () => {
  it("valida todos os guias enriquecidos e os FAQs realmente renderizados", () => {
    let audited = 0;
    for (const category of SERVICE_CATEGORIES) {
      const entry = getEnrichedServiceCategory(category.slug);
      if (!entry) continue;
      const canonical = SITE + "/servicos/" + category.slug;
      const metadata = head(ServiceRoute, { params: { categoria: category.slug } });
      expect(metadata.links).toContainEqual({ rel: "canonical", href: canonical });
      const faq = renderToStaticMarkup(<GuideFrequentlyAskedQuestions guide={entry.guide} />);
      const result = auditJsonLdDocument(documentFor(metadata, faq), {
        canonical, requiredTypes: brochure, checkVisibleFaq: true,
      });
      expect(result.errors, category.slug).toEqual([]);
      expect(result.counts["FAQPage"]).toBe(1);
      expect(result.counts["Question"]).toBe(4);
      audited++;
    }
    expect(audited).toBe(8);
  });

  it("valida breadcrumbs de cidade, categoria e perfil elegível e exclui os ausentes", () => {
    const fixtures = [
      { route: CityRoute, canonical: SITE + "/cidades/pr/curitiba", data: { city: { name: "Curitiba", uf: "PR", slug: "curitiba", count: 1 } } },
      { route: CategoryRoute, canonical: SITE + "/categorias/redes", data: { category: { slug: "redes", label: "Redes", count: 1 } } },
      { route: ProfileRoute, canonical: SITE + "/tecnicos/perfil-sintetico", data: { display_name: "Perfil sintético", public_slug: "perfil-sintetico", seoLinks: { city: null, categories: [], related: [] } } },
    ];
    for (const fixture of fixtures) {
      const input = { loaderData: fixture.data, params: { tecnicoId: "perfil-sintetico" } };
      const metadata = head(fixture.route, input);
      expect(metadata.links).toContainEqual({ rel: "canonical", href: fixture.canonical });
      expect(auditJsonLdDocument(documentFor(metadata), {
        canonical: fixture.canonical, requiredTypes: ["BreadcrumbList"],
      }).errors).toEqual([]);
      const absent = head(fixture.route, { params: { tecnicoId: "perfil-sintetico" } });
      expect(auditJsonLdDocument(documentFor(absent), {
        canonical: fixture.canonical, forbiddenTypes: brochure,
      }).errors).toEqual([]);
    }
    const missingService = head(ServiceRoute, { params: { categoria: "inexistente" } });
    expect(auditJsonLdDocument(documentFor(missingService), {
      canonical: SITE + "/servicos/inexistente", forbiddenTypes: brochure,
    }).errors).toEqual([]);
  });

  it("detecta JSON inválido, tipo obrigatório ausente, duplicação, URLs e contato", () => {
    const canonical = SITE + "/categorias/redes";
    const good = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Início", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: "Redes", item: canonical },
    ] };
    const document = new DOMParser().parseFromString(
      '<script type="application/ld+json">{"invalid":</script>', "text/html",
    );
    expect(auditJsonLdDocument(document, { canonical, requiredTypes: ["Article"] }).errors)
      .toEqual(expect.arrayContaining([expect.stringContaining("JSON inválido"), expect.stringContaining("Article ausente")]));
    const withNodes = (nodes: unknown[]) => documentFor({ links: [], meta: nodes.map(node => ({"script:ld+json": node})) });
    expect(auditJsonLdDocument(withNodes([good, good]), { canonical }).errors)
      .toContain("página: BreadcrumbList duplicado");
    const bad = { ...good, itemListElement: [{ "@type": "ListItem", position: 2, name: "", item: "https://example.com/" }], telephone: "000000" };
    const errors = auditJsonLdDocument(withNodes([bad]), { canonical }).errors.join(";");
    expect(errors).toContain("ListItem:");
    expect(errors).toContain("item final divergente");
    expect(errors).toContain("campo de contato/endereço não autorizado");
    expect(errors).not.toContain("000000");
    const organization = { "@context": "https://schema.org", "@type": "Organization", name: "Sintético", url: SITE, sameAs: ["https://example.com/", ["https://wa.me/000000", "mailto:fixture@example.invalid"]] };
    const arrayErrors = auditJsonLdDocument(withNodes([organization]), { canonical }).errors;
    expect(arrayErrors.filter(error => error.includes("link de contato privado"))).toHaveLength(2);
    expect(arrayErrors.join(";")).not.toContain("000000");
    expect(arrayErrors.join(";")).not.toContain("fixture@example.invalid");
  });

  it("reprova divergências de FAQ, Article, canonical e o schema de página inexistente", () => {
    const entry = getEnrichedServiceCategory("redes");
    if (!entry) throw new Error("Catálogo editorial ausente");
    const canonical = SITE + "/servicos/redes";
    const metadata = head(ServiceRoute, { params: { categoria: "redes" } });
    const doc = documentFor(metadata, "<section><h2 id='perguntas-frequentes'>FAQ</h2><details><summary><span>Outra pergunta</span></summary><p>Outra resposta</p></details></section>");
    expect(auditJsonLdDocument(doc, { canonical, checkVisibleFaq: true }).errors.join(";")).toContain("diverge do conteúdo visível");
    const script = doc.querySelector("script");
    if (!script) throw new Error("JSON-LD ausente");
    const graph = JSON.parse(script.textContent ?? "");
    delete graph["@graph"][0].hasPart.headline;
    graph["@graph"][0].breadcrumb.itemListElement[2].item = SITE + "/errado";
    graph["@graph"][1].mainEntity[0].acceptedAnswer.text = "";
    script.textContent = JSON.stringify(graph);
    const result = auditJsonLdDocument(doc, { canonical, forbiddenTypes: ["FAQPage"] }).errors.join(";");
    for (const rule of ["Article.headline ausente", "item final divergente", "Question/acceptedAnswer obrigatórios", "FAQPage indevido"])
      expect(result).toContain(rule);
  });
});
