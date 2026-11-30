import { describe, expect, it } from "vitest";
import {
  TECHNICAL_EXPANSION,
  EXPANSION_SERVICES,
  expandedDiscoveryCategories,
  expandedLocalTriage,
} from "./technical-expansion";
import {
  discoveryChoices,
  rankDiscoverySuggestions,
  resolveDiscoveryChoice,
} from "./nearby-discovery";
import { serviceSlug } from "./service-taxonomy";
import { validateCatalogDraft } from "./admin-catalog-validation";
import { buildTriageHandoff } from "./triage-handoff";
import { saveTriageDraft, consumeTriageDraft } from "./triage-draft";

const active = [
  ...TECHNICAL_EXPANSION,
  { slug: "redes", label: "Redes e conectividade", description: "" },
  { slug: "computadores", label: "Computadores e notebooks", description: "" },
  { slug: "impressoras", label: "Impressoras", description: "" },
];
const services = EXPANSION_SERVICES.map(({ categorySlug, ...entry }) => ({
  ...entry,
  category_slug: categorySlug,
}));
const options = discoveryChoices(active, services);
const rank = (query: string) =>
  rankDiscoverySuggestions(options, query, active, services).map((item) => item.value);

describe("Expansão eletrônica com catálogo efetivamente ativo", () => {
  it.each([
    ["Minha televisão está sem imagem", "tvs-e-monitores"],
    ["Meu iPhone não carrega", "celulares-e-tablets"],
    ["Meu iPad não liga", "celulares-e-tablets"],
    ["Meu rádio está mudo", "audio-e-som"],
    ["A caixa de som parou", "audio-e-som"],
    ["Meu PS5 não liga", "videogames-e-consoles"],
    ["Meu projetor não funciona", "eletronicos-e-equipamentos"],
    ["Minha câmera fotográfica está quebrada", "eletronicos-e-equipamentos"],
  ])("reconhece %s apenas no catálogo ativo", (query, slug) => {
    expect(expandedLocalTriage(query, active)?.category).toBe(slug);
    expect(rank(query)).toContain(slug);
    expect(expandedLocalTriage(query, [])?.category).toBe("Todas");
    const inactive = active.filter((item) => item.slug !== slug);
    expect(
      rankDiscoverySuggestions(discoveryChoices(inactive, services), query, inactive, services),
    ).toEqual([]);
  });
  it("não confunde TV com Wi-Fi ou câmera fotográfica com segurança", () => {
    expect(expandedDiscoveryCategories("Minha TV não conecta no Wi-Fi", active)).toEqual([
      "tvs-e-monitores",
    ]);
    expect(
      expandedDiscoveryCategories(
        "Minha TV não conecta no Wi-Fi",
        active.filter((item) => item.slug !== "tvs-e-monitores"),
      ),
    ).toEqual([]);
    expect(expandedLocalTriage("Meu notebook e meu celular não ligam", active)?.category).toBe(
      "Todas",
    );
    expect(
      expandedLocalTriage(
        "Meu notebook e meu celular não ligam",
        active.filter((item) => item.slug !== "celulares-e-tablets"),
      )?.category,
    ).toBe("Todas");
    expect(expandedLocalTriage("Meu notebook não liga", active)).toBeNull();
  });
  it("transporta categoria e serviço reais sem atribuir técnico ou endereço", () => {
    const query = "Minha televisão não liga";
    const result = expandedLocalTriage(query, active)!;
    const outcome = buildTriageHandoff(result, query, { city: "", uf: "" }, active, services, []);
    expect(outcome.search.especialidade).toBe("tvs-e-monitores");
    expect(outcome.search.servico).toBe("conserto-de-tv");
    expect(
      resolveDiscoveryChoice(options, "Conserto de TV", "service:conserto-de-tv", active, services),
    ).toEqual({ especialidade: "tvs-e-monitores", servico: "conserto-de-tv" });
    sessionStorage.clear();
    expect(
      saveTriageDraft({
        description: query,
        category: result.category,
        city: "",
        region: "",
        directory: outcome.search,
      }),
    ).toBe(true);
    expect(consumeTriageDraft()?.category).toBe("tvs-e-monitores");
  });
  it("separa escopo preventivo, corretivo e conector sem mudar os identificadores", () => {
    expect(TECHNICAL_EXPANSION).toHaveLength(5);
    expect(EXPANSION_SERVICES).toHaveLength(26);
    const get = (slug: string) => EXPANSION_SERVICES.find((entry) => entry.slug === slug);
    const preventive = get("manutencao-de-console");
    const repair = get("conserto-de-videogame");
    expect(preventive?.categorySlug).toBe("videogames-e-consoles");
    expect(preventive?.description).toContain("preventiva");
    expect(preventive?.description).not.toContain("corretiv");
    expect(repair?.categorySlug).toBe("videogames-e-consoles");
    expect(repair?.description).toContain("corretivo");
    const connector = get("reparo-de-conector-de-carregamento");
    expect(connector?.categorySlug).toBe("celulares-e-tablets");
    expect(connector?.description).toContain("smartphones e tablets");
  });
  it("prepara slugs estáveis e propostas válidas, sem duplicatas", () => {
    const all = [...TECHNICAL_EXPANSION, ...EXPANSION_SERVICES];
    expect(new Set(all.map((item) => item.slug)).size).toBe(all.length);
    for (const item of all) {
      expect(item.slug).toBe(serviceSlug(item.label));
      const categorySlug = "categorySlug" in item ? item.categorySlug : "";
      expect(
        validateCatalogDraft(
          {
            kind: categorySlug ? "service" : "category",
            slug: item.slug,
            label: item.label,
            description: item.description,
            displayOrder: String(item.displayOrder),
            categorySlug,
          },
          active.map((x) => x.slug),
        ).error,
      ).toBeNull();
    }
  });
});
