import { GUIDE_PATHS } from "@/lib/public-guides";
import { ENRICHED_CATEGORY_PATHS } from "@/lib/service-catalog";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { buildPublicSitemapXml, PUBLIC_PATHS, SITE } from "./public-sitemap";

describe("Sitemap dinâmico com técnicos publicados", () => {
  it("mantém 20 rotas públicas e adiciona somente slugs legítimos de profissionais publicados", () => {
    const xml = buildPublicSitemapXml([
      { public_slug: "tecnico-curitiba", updated_at: "2026-11-10T12:00:00Z" },
      { public_slug: "tecnica-cftv-sp", updated_at: "2026-11-09T10:00:00Z" },
      { public_slug: "tecnico-curitiba", updated_at: "2026-11-10T12:00:00Z" },
      { public_slug: "../admin" },
      { public_slug: "<script>" },
      { public_slug: "" },
      { public_slug: null },
    ]);
    expect(PUBLIC_PATHS).toHaveLength(20);
    expect(SITE).toBe("https://www.encontreumtecnico.com.br");
    expect(xml).toContain("<loc>" + SITE + "/tecnicos/tecnico-curitiba</loc>");
    expect(xml).toContain("<lastmod>2026-11-10</lastmod>");
    expect(xml).toContain("<loc>" + SITE + "/tecnicos/tecnica-cftv-sp</loc>");
    expect(xml.match(/<loc>[^<]+tecnico-curitiba<\/loc>/g)).toHaveLength(1);
    expect(xml).not.toContain("/admin");
    expect(xml).not.toContain("<script>");
    expect(xml).not.toContain("/area-cliente");
    expect(xml).not.toContain("/acesso-contato");
    expect(xml.match(/<url>/g)).toHaveLength(PUBLIC_PATHS.length + GUIDE_PATHS.length + ENRICHED_CATEGORY_PATHS.length + 2);
    expect(xml).toContain(SITE + "/cobertura</loc>");
    expect(xml).toContain(SITE + "/ecossistema</loc>");
    expect(xml).toContain(SITE + "/lp3</loc>");
    expect(xml).not.toContain(SITE + "/lp4</loc>");
    expect(xml).toContain(SITE + "/guias</loc>");
    expect(xml).toContain(SITE + "/servicos/computadores</loc>");
    expect(xml).toContain(SITE + "/servicos/cftv</loc>");
    expect(xml).toContain(SITE + "/servicos/redes</loc>");
    expect(xml).toContain(SITE + "/servicos/impressoras</loc>");
    expect(xml).toContain(SITE + "/servicos/software</loc>");
    expect(xml).toContain(SITE + "/servicos/climatizacao</loc>");
  });
  it("publica lastmod editorial somente nas oito categorias enriquecidas", () => {
    const xml = buildPublicSitemapXml([]);
    expect(ENRICHED_CATEGORY_PATHS).toHaveLength(8);
    for (const path of ENRICHED_CATEGORY_PATHS) {
      expect(xml).toContain(`<url><loc>${SITE}${path}</loc><lastmod>2026-11-11</lastmod></url>`);
    }
    expect(xml.match(/<lastmod>/g)).toHaveLength(8);
    for (const path of [...PUBLIC_PATHS, ...GUIDE_PATHS]) {
      expect(xml).toContain(`<url><loc>${SITE}${path}</loc></url>`);
    }
    expect(buildPublicSitemapXml([], [], [], { includeStatic: false })).not.toContain("<lastmod>");
    expect(buildPublicSitemapXml([], [], [], { includeStatic: false })).not.toContain("<url>");
  });
  it("declara fonte moderada, paginação, 503 e sem cache", () => {
    const handler = readFileSync("src/routes/sitemap[.]xml.ts", "utf8");
    const graph = readFileSync("src/lib/public-seo-graph.functions.ts", "utf8");
    expect(handler).toContain("getPublicGraphSnapshot()");
    expect(handler).toContain("buildPublicSitemapIndexXml(graph)");
    expect(graph).toContain('.eq("status", "aprovado")');
    expect(graph).toContain("readPublicEligibleRows(");
    expect(graph).toContain('.range(page * BATCH, (page + 1) * BATCH - 1)');
    expect(handler).toContain("status: 503");
    expect(handler).toContain('"Cache-Control": "no-store, max-age=0"');
    expect(handler).not.toContain("s-maxage=900");
    expect(handler).not.toContain("SERVICE_ROLE");
    expect(handler).not.toContain("contact_phone");
    expect(handler).not.toContain("auth.users");
  });
});
