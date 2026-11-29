import { describe, expect, it } from "vitest";
import { triageLocally } from "./problem-triage-local";
import { buildTriageHandoff, triageAreaCandidate } from "./triage-handoff";

const categories = [
  { slug: "computadores", label: "Computadores e notebooks", description: "" },
  { slug: "redes", label: "Redes e conectividade", description: "" },
  { slug: "impressoras", label: "Impressoras", description: "" },
];
const services = [
  { slug: "manutencao-notebook", label: "Manutenção de notebooks", category_slug: "computadores" },
  { slug: "configuracao-roteadores", label: "Configuração de roteadores", category_slug: "redes" },
];
const municipality = { id: 4106902, name: "Curitiba", uf: "PR", latitude: 0, longitude: 0 };
const home = { city: "Curitiba", uf: "PR", neighborhood: "Boqueirão" };
const description = "Meu notebook não liga";
const result = triageLocally(description);

describe("contexto da triagem para o motor universal", () => {
  it("carrega serviço ativo e município escolhido sem enviar problema pela URL", () => {
    const handoff = buildTriageHandoff(result, description, triageAreaCandidate(result, description, home),
      categories, services, [municipality]);
    expect(handoff.label).toBe("Manutenção de notebooks");
    expect(handoff.context).toMatchObject({ mode: "managed", initialProblem: description, categorySlug: "computadores",
      serviceSlug: "manutencao-notebook", city: "Curitiba", uf: "PR", neighborhood: "Boqueirão" });
    expect(handoff.context).not.toHaveProperty("service");
    expect(handoff.search).toMatchObject({ especialidade: "computadores", servico: "manutencao-notebook",
      cidade: "Curitiba", uf: "PR", prioridade: "regiao", bairro: "Boqueirão" });
    expect(JSON.stringify(handoff.search)).not.toContain(description);
  });

  it("não atribui a UF/bairro da Home a uma cidade diferente", () => {
    const text = description + ", moro em Campinas.";
    const local = triageLocally(text);
    const area = triageAreaCandidate(local, text, home);
    expect(area).toEqual({ city: "Campinas", uf: "" });
    const handoff = buildTriageHandoff(local, text, area, categories, services, [municipality]);
    expect(handoff.context).toMatchObject({ city: "Campinas" });
    expect(handoff.context).not.toHaveProperty("uf");
    expect(handoff.search).toMatchObject({ cidade: "", uf: "", bairro: "", prioridade: "nacional" });
  });

  it("valida a UF expressa junto com o município, mesmo se diferente da Home", () => {
    const text = description + ", moro em Campinas/SP.";
    const local = triageLocally(text);
    const area = triageAreaCandidate(local, text, home);
    expect(area).toEqual({ city: "Campinas", uf: "SP" });
    const handoff = buildTriageHandoff(local, text, area, categories, services, [{ ...municipality, name: "Campinas", uf: "SP", id: 3509502 }]);
    expect(handoff.search).toMatchObject({ cidade: "Campinas", uf: "SP", bairro: "", prioridade: "regiao" });
  });

  it("não transforma serviço inativo, desconhecido ou ambíguo em slug", () => {
    expect(buildTriageHandoff(result, description, home, categories, [], []).context).not.toHaveProperty("serviceSlug");
    expect(buildTriageHandoff(result, description, home, [], services, []).search.especialidade).toBe("Todas");
    const mixed = "Meu notebook e roteador não funcionam";
    const handoff = buildTriageHandoff({ ...result, category: "computadores" }, mixed, home, categories, services, []);
    expect(handoff.context).not.toHaveProperty("serviceSlug");
  });

  it("preserva a natureza aproximada da localização por IP", () => {
    const approximate = triageAreaCandidate(result, description, { ...home, source: "ip" });
    const handoff = buildTriageHandoff(result, description, approximate, categories, services, [municipality]);
    expect(handoff.context).not.toHaveProperty("city");
    expect(handoff.search).toMatchObject({ cidade: "Curitiba", uf: "PR", bairro: "" });
    const text = description + ", moro em Curitiba.";
    expect(triageAreaCandidate(triageLocally(text), text, { ...home, source: "ip" })).toEqual({ city: "Curitiba", uf: "" });
  });

  it("não confirma combinação geográfica inválida ou lista indisponível", () => {
    const invalid = buildTriageHandoff(result, description, { city: "Curitiba", uf: "AP" }, categories, services, [municipality]);
    expect(invalid.municipality).toBeUndefined();
    expect(invalid.search).toMatchObject({ cidade: "", uf: "", prioridade: "nacional" });
  });
});
