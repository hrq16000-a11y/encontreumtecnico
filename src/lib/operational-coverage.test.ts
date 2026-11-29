import { describe, expect, it } from "vitest";
import { exactMunicipality, operationalCoverage, referenceDistanceKm, type GeographicTechnician, type MunicipalityReference } from "./operational-coverage";
import { groupTechniciansByDeclaredArea, localMatchLabel, rankTechniciansByDeclaredArea } from "./technician-local-ranking";

const curitiba: MunicipalityReference = { id: 4106902, name: "Curitiba", uf: "PR", latitude: -25.4284, longitude: -49.2733 };
const saoJose: MunicipalityReference = { id: 4125506, name: "São José dos Pinhais", uf: "PR", latitude: -25.5347, longitude: -49.2031 };
const area = { uf: "PR", cidade: "Curitiba", bairro: "", operational: true };
const tech = (overrides: Partial<GeographicTechnician> = {}) => ({
  city: saoJose.name, state_uf: "PR", neighborhood: null, online_now: false, ...overrides,
});
const row = (overrides: Partial<GeographicTechnician> = {}, base: MunicipalityReference | null = saoJose, modalities: string[] = []) => {
  const technician = tech(overrides);
  return { ...technician, service_modalities: modalities, search_coverage: operationalCoverage(technician, area, curitiba, base) };
};

describe("cobertura operacional", () => {
  it("resolve apenas município IBGE inequívoco, normalizando acentos", () => {
    expect(exactMunicipality([saoJose], { uf: "pr", cidade: "Sao Jose dos Pinhais" })).toEqual(saoJose);
    expect(exactMunicipality([curitiba], { uf: "SC", cidade: "Curitiba" })).toBeNull();
    expect(exactMunicipality([curitiba, { ...curitiba, id: 4201000, uf: "SC" }], { uf: "", cidade: "Curitiba" })).toBeNull();
  });
  it("não empresta bairro, nem amplia cobertura estadual para município inexistente", () => {
    expect(operationalCoverage(tech({ coverage_city_ids: [curitiba.id], neighborhood: "Centro" }), { ...area, bairro: "Centro" }, curitiba, saoJose).kind).toBe("declared-city");
    expect(operationalCoverage(tech({ covers_entire_state: true }), area, null, saoJose).kind).toBe("same-state");
  });
  it("calcula referência municipal sem presumir cobertura e rejeita coordenadas inválidas", () => {
    expect(referenceDistanceKm(curitiba, saoJose)).toBeGreaterThan(10);
    expect(referenceDistanceKm(curitiba, saoJose)).toBeLessThan(20);
    expect(row({service_radius_km: 30}).search_coverage.kind).toBe("radius-reference");
    expect(row({service_radius_km: 1}).search_coverage.kind).toBe("nearby-reference");
    expect(row({service_radius_km: 30}, { ...saoJose, latitude: 999 }).search_coverage.kind).toBe("same-state");
    expect(row({service_radius_km: 30}, null).search_coverage.kind).toBe("same-state");
  });
  it("prioriza cobertura antes de raio/proximidade e separa as alternativas", () => {
    const declared = row({ coverage_city_ids: [curitiba.id], state_uf: "SP" }, null);
    const radius = row({ service_radius_km: 30 });
    const nearby = row();
    const distant = row({ city: "Campinas", state_uf: "SP" }, null);
    const ranked = rankTechniciansByDeclaredArea([distant, nearby, radius, declared], area);
    expect(ranked).toEqual([declared, radius, nearby, distant]);
    const groups = groupTechniciansByDeclaredArea(ranked, area);
    expect(groups.local).toEqual([declared]);
    expect(groups.radius).toEqual([radius]);
    expect(groups.nearby).toEqual([nearby]);
    expect(localMatchLabel(radius, area)).toContain("referência IBGE");
    expect(localMatchLabel(radius, {...area, cidade: "Londrina"})).toBeNull();
  });
  it("separa suporte remoto explícito sem deduzir modalidade híbrida", () => {
    const remote = row({}, null, ["remote"]), hybrid = row({}, null, ["hybrid"]);
    const groups = groupTechniciansByDeclaredArea([remote, hybrid], {...area, modalidade: "remote"});
    expect(groups.remote).toEqual([remote]);
    expect(groups.local).toEqual([]);
    expect(localMatchLabel(remote, {...area, modalidade: "remote"})).toBe("Suporte remoto declarado");
  });
});
