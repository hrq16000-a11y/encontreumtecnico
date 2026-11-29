import { describe, expect, it } from "vitest";
import { buildPublicGraph } from "@/lib/public-seo-graph";
import { homeRegionalCounts } from "@/lib/home-regional-counts";

describe("Home coverage counts", () => {
  const row = (slug: string, city: string, uf: string, specialties: string[]) => ({
    public_slug: slug, display_name: "Perfil publicado", city, state_uf: uf, specialties, service_slugs: [],
  });
  const graph = buildPublicGraph([
    row("perfil-a", "Curitiba", "PR", ["cftv", "cftv", "redes"]),
    row("perfil-a", "Curitiba", "PR", ["cftv"]),
    row("perfil-b", "Curitiba", "PR", ["cftv", "inativa"]),
    row("perfil-c", "Curitiba", "SC", ["cftv"]),
    row("perfil-d", "Londrina", "PR", ["cftv"]),
    row("perfil-e", "Curitiba Metropolitana", "PR", ["cftv"]),
  ], [{name:"Curitiba",uf:"PR"},{name:"Londrina",uf:"PR"}],
    [{slug:"cftv",label:"CFTV"},{slug:"redes",label:"Redes"}]);

  it("counts distinct public profiles of the exact verified city/UF and active categories only", () => {
    expect(homeRegionalCounts(graph, "PR", "curitiba")).toEqual({
      city: "Curitiba", uf: "PR", total: 2, categories: [{slug:"cftv",count:2},{slug:"redes",count:1}],
    });
  });
  it("does not infer municipality, coverage or a zero when no confirmed city exists", () => {
    expect(homeRegionalCounts(graph, "SC", "curitiba")).toBeNull();
    expect(homeRegionalCounts(graph, "PR", "curitiba-metropolitana")).toBeNull();
  });
});
