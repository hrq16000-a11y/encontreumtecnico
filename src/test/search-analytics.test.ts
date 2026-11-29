import { describe, expect, it } from "vitest";
import { analyticsAllowed, prepareSearchAnalytics, toSearchEvent } from "@/lib/search-analytics";

describe("search analytics privacy", () => {
  it("does not collect when analysis is rejected", () => { expect(analyticsAllowed('{"analytics":false}')).toBe(false); });
  it("does not collect before consent", () => { expect(analyticsAllowed(null)).toBe(false); });
  it("collects when analysis is accepted", () => { expect(analyticsAllowed('{"analytics":true}')).toBe(true); });
  it("records category, real input city and active filters without identity", () => {
    expect(toSearchEvent({ especialidade: "CFTV", cidade: " Curitiba ", regiao: "", resultCount: 3 })).toEqual({ category: "CFTV", city: "Curitiba", region: "", filters: ["especialidade", "cidade"], result_count: 3 });
  });
});

describe("catalog-only analytics", () => {
  const search = { especialidade: "cftv", cidade: "curitiba", uf: "PR", regiao: "Sul", pagina: 1 };
  const categories = [{ slug: "cftv" }];
  const cities = [{ name: "Curitiba", uf: "PR" }];
  it("uses official names and category, not visitor-entered strings", () => {
    expect(prepareSearchAnalytics(search, categories, cities, 4)).toEqual({ especialidade: "cftv", cidade: "Curitiba", regiao: "Sul", resultCount: 4 });
    expect(prepareSearchAnalytics({ ...search, cidade: "Rua privada 123", regiao: "fulano@email.example" }, categories, cities, 0)).toEqual({ especialidade: "cftv", cidade: "", regiao: "", resultCount: 0 });
    expect(prepareSearchAnalytics({ ...search, uf: "SC" }, categories, cities, 0)?.cidade).toBe("");
    expect(prepareSearchAnalytics({ ...search, especialidade: "fulano@email.example" }, categories, cities, 0)).toBeNull();
  });
  it("does not record pagination as another search", () => {
    expect(prepareSearchAnalytics({ ...search, pagina: 2 }, categories, cities, 0)).toBeNull();
  });
});
