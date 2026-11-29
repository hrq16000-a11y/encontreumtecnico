import { readServiceModalityDeclaration, confirmedServiceModalityDeclaration } from "./service-modality-contract";
import { describe, expect, it } from "vitest";
import { declaredServiceModalities, serviceModalityMatch, publicServiceModalitySummary, suggestServiceModality } from "./service-modality-contract";

describe("declarações explícitas de modalidade", () => {
  it("não infere modalidade de transporte ou ferramentas", () => {
    expect(serviceModalityMatch({ can_travel: true }, "onsite")).toBe("unknown");
    expect(serviceModalityMatch([], "remote")).toBe("unknown");
  });
  it("normaliza apenas códigos permitidos sem duplicatas", () => {
    expect(declaredServiceModalities(["remote", "remote", "invalid", "bench"])).toEqual(["bench", "remote"]);
  });
  it("não presume que híbrido significa qualquer outra modalidade", () => {
    expect(serviceModalityMatch(["hybrid"], "remote")).toBe("not_declared");
    expect(serviceModalityMatch(["remote"], "remote")).toBe("declared");
  });
});

describe("apresentação e orientação inicial", () => {
  it("explicita ausência de oferta e não revela conteúdo inesperado", () => {
    expect(publicServiceModalitySummary(undefined)).toMatch(/não informadas/);
    expect(publicServiceModalitySummary(["telefone privado", "remote", "remote"])).toBe("Modalidades declaradas: Suporte remoto. Confirme disponibilidade.");
    expect(publicServiceModalitySummary(["bench"])).toContain("logística a combinar");
    expect(publicServiceModalitySummary(["hybrid"])).not.toContain("Suporte remoto");
  });
  it("orienta falhas físicas e indisponibilidade da conexão sem prometer remoto", () => {
    for (const problem of ["Notebook não liga", "Celular não carrega", "TV sem imagem", "Internet cai constantemente"]) {
      expect(suggestServiceModality("computadores", problem)).not.toMatch(/remoto/i);
    }
    expect(suggestServiceModality("computadores", "Preciso configurar o notebook, que liga normalmente e está com internet")).toMatch(/remoto pode ser uma opção/);
  });
  it("não presume oferta a partir da especialidade, de texto vago ou conexão negada", () => {
    expect(suggestServiceModality("software", "Preciso de ajuda")).toMatch(/não há informação suficiente/);
    expect(suggestServiceModality("Todas", "Configurar servidor sem internet")).not.toMatch(/remoto/i);
    expect(suggestServiceModality("software", "Preciso atualizar, mas não está com internet")).not.toMatch(/remoto pode ser uma opção/);
    expect(suggestServiceModality("software", "Preciso configurar, o equipamento está conectado à tomada")).not.toMatch(/remoto pode ser uma opção/);
    expect(suggestServiceModality("cftv", "Preciso instalar câmeras")).toMatch(/presencial/);
  });
});


describe("snapshot administrativo estrito", () => {
  it("distingue indisponível, não informado, limpeza e declaração", () => {
    expect(readServiceModalityDeclaration(undefined)).toBeUndefined();
    expect(readServiceModalityDeclaration(["remote", "fake"])).toBeUndefined();
    expect(readServiceModalityDeclaration(["remote", "remote"])).toBeUndefined();
    expect(readServiceModalityDeclaration(null)).toBeNull();
    expect(readServiceModalityDeclaration([])).toEqual([]);
    expect(confirmedServiceModalityDeclaration(null, [])).toBe(false);
    expect(confirmedServiceModalityDeclaration(["remote", "onsite"], ["onsite", "remote"])).toBe(true);
    expect(confirmedServiceModalityDeclaration(["remote", "fake"], ["remote"])).toBe(false);
  });
});
