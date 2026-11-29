import { beforeEach, describe, expect, it, vi } from "vitest";
import { consumeTriageDraft, saveTriageDraft, directoryTriageProblem, clearDirectoryTriageHandoff } from "./triage-draft";

describe("rascunho privado da triagem", () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useRealTimers();
  });

  it("transporta categoria, descrição e cidade uma só vez", () => {
    expect(saveTriageDraft({
      description: "Meu notebook não liga, preciso de ajuda",
      category: "Computador",
      city: "Curitiba",
      region: "Boqueirão",
    })).toBe(true);
    const draft = consumeTriageDraft();
    expect(draft).toMatchObject({
      description: "Meu notebook não liga, preciso de ajuda",
      category: "computadores",
      city: "Curitiba",
      region: "Boqueirão",
    });
    expect(consumeTriageDraft()).toBeNull();
  });

  it("recusa descrição insuficiente", () => {
    expect(saveTriageDraft({ description: "oi", category: "Todas", city: "", region: "" })).toBe(false);
    expect(consumeTriageDraft()).toBeNull();
  });

  it("expira após 30 minutos", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-09T20:00:00Z"));
    saveTriageDraft({ description: "Impressora não imprime nem copia", category: "impressoras", city: "", region: "" });
    vi.advanceTimersByTime(30 * 60 * 1000 + 1);
    expect(consumeTriageDraft()).toBeNull();
    vi.useRealTimers();
  });
});

describe("handoff privado entre triagem e diretório", () => {
  beforeEach(() => { sessionStorage.clear(); vi.useRealTimers(); });
  const description = "Notebook não liga desde ontem";
  const search = { especialidade: "computadores", servico: "manutencao-notebook", cidade: "Curitiba",
    uf: "PR", bairro: "", regiao: "", prioridade: "regiao" as const };
  it("reaproveita descrição somente no mesmo contexto e conserva o rascunho", () => {
    saveTriageDraft({ description, category: "computadores", city: "Curitiba", region: "", directory: search });
    expect(directoryTriageProblem({ ...search, pagina: 2, modalidade: "" })).toBe(description);
    expect(directoryTriageProblem({ ...search, cidade: "Londrina" })).toBeUndefined();
    expect(directoryTriageProblem({ ...search, servico: "" })).toBeUndefined();
    expect(directoryTriageProblem({ ...search, modalidade: "remote" })).toBeUndefined();
    expect(consumeTriageDraft()?.description).toBe(description);
  });
  it("não transfere o problema anterior para uma nova busca direta, mesmo com os mesmos filtros", () => {
    saveTriageDraft({ description, category: "computadores", city: "Curitiba", region: "", directory: search });
    clearDirectoryTriageHandoff();
    expect(directoryTriageProblem(search)).toBeUndefined();
    expect(consumeTriageDraft()?.description).toBe(description);
  });
  it("ignora triagem antiga e expirada", () => {
    saveTriageDraft({ description, category: "computadores", city: "Curitiba", region: "" });
    expect(directoryTriageProblem(search)).toBeUndefined();
    vi.useFakeTimers();
    saveTriageDraft({ description, category: "computadores", city: "Curitiba", region: "", directory: search });
    vi.advanceTimersByTime(30 * 60 * 1000 + 1);
    expect(directoryTriageProblem(search)).toBeUndefined();
    vi.useRealTimers();
  });
});
