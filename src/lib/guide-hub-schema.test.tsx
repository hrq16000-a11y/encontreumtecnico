import { describe, expect, it, vi } from "vitest";
import type { ComponentType, ReactNode } from "react";
import { fireEvent, render, within } from "@testing-library/react";
import { SITE } from "./public-sitemap";
import { ENRICHED_CATEGORY_PATHS } from "./service-catalog";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (config: unknown) => config,
  Link: ({ to, params, children }: { to: string; params?: { categoria: string }; children: ReactNode }) =>
    <a href={to.replace("$categoria", params?.categoria ?? "")}>{children}</a>,
}));
vi.mock("@/components/page-placeholder", () => ({
  PageShell: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/adsense-public-unit", () => ({ AdSensePublicUnit: () => null }));
vi.mock("@/lib/free-search-help", () => ({ openFreeHelp: vi.fn() }));

import { Route } from "../routes/guias.index";

type Breadcrumb = { "@type": string; position: number; name: string; item: string };
type ListEntry = { "@type": string; position: number; name: string; url: string };
type Schema = {
  "@context": string; "@type": string; "@id": string; url: string; name: string;
  inLanguage: string;
  breadcrumb: { "@type": string; itemListElement: Breadcrumb[] };
  mainEntity: { "@type": string; itemListElement: ListEntry[] };
};
const route = Route as unknown as {
  head: () => { links: Array<{ rel: string; href: string }>; meta: Array<Record<string, unknown>> };
  component: ComponentType;
};
const canonical = SITE + "/guias";

describe("R22: structured data for the public guide hub", () => {
  it("emits one CollectionPage with the canonical URL and the visible breadcrumb", () => {
    const head = route.head();
    const schemas = head.meta.flatMap(meta => meta["script:ld+json"] ? [meta["script:ld+json"] as Schema] : []);
    expect(schemas).toHaveLength(1);
    const schema = schemas[0];
    if (!schema) throw new Error("Missing guide hub schema");
    expect(head.links).toEqual([{ rel: "canonical", href: canonical }]);
    expect(schema).toMatchObject({
      "@context": "https://schema.org", "@type": "CollectionPage", "@id": canonical,
      url: canonical, inLanguage: "pt-BR",
    });
    const { container } = render(<route.component />);
    expect(schema.name).toBe(container.querySelector("h1")?.textContent);
    const nav = container.querySelector('nav[aria-label="Caminho de navegação"]')!;
    expect(schema.breadcrumb).toEqual({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Início", item: SITE + "/" },
        { "@type": "ListItem", position: 2, name: "Especialidades", item: SITE + "/servicos" },
        { "@type": "ListItem", position: 3, name: "Assuntos", item: canonical },
      ],
    });
    expect(nav.textContent).toContain("Início / Especialidades / Assuntos");
  });

  it("lists precisely the rendered enriched categories in order, without fabricated offers or duplicates", () => {
    const schema = route.head().meta.find(meta => meta["script:ld+json"])?.["script:ld+json"] as Schema;
    const { container } = render(<route.component />);
    const cards = Array.from(container.querySelectorAll("main > ul > li"));
    const expected = cards.map((card, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: card.querySelector("h2")?.textContent,
      url: SITE + card.querySelector("a")?.getAttribute("href"),
    }));
    expect(cards.length).toBeGreaterThan(0);
    expect(schema.mainEntity).toEqual({ "@type": "ItemList", itemListElement: expected });
    expect(expected.map(item => item.url)).toEqual(ENRICHED_CATEGORY_PATHS.map(path => SITE + path));
    expect(new Set(expected.map(item => item.url)).size).toBe(expected.length);
    expect(JSON.stringify(schema)).not.toMatch(/"@type":"(?:Offer|Product|Review|LocalBusiness)"/);
  });

  it("filters only the rendered topics by text, restores the full catalogue and preserves focus", () => {
    const { container } = render(<route.component />);
    const cards = () => Array.from(container.querySelectorAll("main > ul > li"));
    const initialNames = cards().map(card => card.querySelector("h2")?.textContent);
    const scope = within(container);
    const input = scope.getByRole("searchbox", { name: "Encontre um assunto nas orientações" });
    const clear = scope.getByRole("button", { name: "Limpar filtro" });
    fireEvent.change(input, { target: { value: "CAMERAS SEGURANCA" } });
    expect(cards().map(card => card.querySelector("h2")?.textContent)).toEqual(["Câmeras e segurança eletrônica"]);
    expect(scope.getByRole("status").textContent).toContain("1 assunto encontrado");
    fireEvent.change(input, { target: { value: "zzzz-sem-resultado-zzzz" } });
    expect(cards()).toHaveLength(0);
    expect(scope.getByText("Nenhum assunto corresponde ao filtro.")).toBeTruthy();
    fireEvent.click(clear);
    expect(cards().map(card => card.querySelector("h2")?.textContent)).toEqual(initialNames);
    expect(document.activeElement).toBe(input);
  });
});
