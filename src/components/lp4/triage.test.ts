import { describe, expect, it } from "vitest";
import { CATALOG_CATEGORIES } from "@/lib/problem-triage-local";
import { analyzeLp4Problem } from "./triage";

const categories = CATALOG_CATEGORIES.map(slug => ({slug, label: "Catálogo: " + slug}));
describe("LP4 local triage on a synthetic symptom set", () => {
  it.each([
    ["Meu notebook não liga", "computadores"],
    ["Computador apresenta tela azul", "computadores"],
    ["Windows com vírus", "software"],
    ["Preciso instalar programa e fazer backup", "software"],
    ["Meu Wi-Fi fica desconectando", "redes"],
    ["Roteador sem internet", "redes"],
    ["Impressora não puxa papel", "impressoras"],
    ["Cartucho apresenta falhas na impressão", "impressoras"],
    ["Câmera de segurança sem imagem", "cftv"],
    ["DVR não liga", "cftv"],
    ["Sensor inteligente não responde", "automacao"],
    ["Automação da casa inteligente travou", "automacao"],
    ["Tomada com mau contato", "eletrica"],
    ["Disjuntor queimado", "eletrica"],
    ["Ar-condicionado não esfria", "climatizacao"],
    ["Evaporadora está pingando", "climatizacao"],
    ["Meu interfone não toca", "comunicacoes"],
    ["Ramal do PABX com ruído", "comunicacoes"],
    ["Preciso de uma arte final", "design-grafico"],
    ["Quero criar logotipo e identidade visual", "design-grafico"],
  ])("classifies %s as %s", (text, slug) => {
    expect(analyzeLp4Problem(text, categories, true)).toMatchObject({kind:"known", category:slug, label:"Catálogo: "+slug});
  });

  it("does not turn ambiguous, inactive or unrecognized symptoms into a category", () => {
    expect(analyzeLp4Problem("Notebook sem Wi-Fi", categories, true)).toEqual({kind:"unknown"});
    expect(analyzeLp4Problem("Algo parou de funcionar", categories, true)).toEqual({kind:"unknown"});
    expect(analyzeLp4Problem("Notebook não liga", categories.filter(c => c.slug !== "computadores"), true)).toEqual({kind:"unknown"});
  });
  it("bounds work and does not use a stale or unavailable catalogue", () => {
    expect(analyzeLp4Problem("notebook", categories, true)).toEqual({kind:"invalid"});
    expect(analyzeLp4Problem("a".repeat(1001), categories, true)).toEqual({kind:"invalid"});
    expect(analyzeLp4Problem("Notebook não liga", categories, false)).toEqual({kind:"unavailable"});
    expect(analyzeLp4Problem("Notebook não liga", [], true)).toEqual({kind:"unavailable"});
  });
  it("does not export text, keywords or inferred location and keeps advice separate from filters", () => {
    const result = analyzeLp4Problem("Notebook não liga; moro em Curitiba, no bairro Centro.", categories, true);
    expect(result).toEqual({kind:"known",category:"computadores",label:"Catálogo: computadores",guidance:expect.stringContaining("Avaliação presencial")});
    expect(JSON.stringify(result)).not.toMatch(/Curitiba|Centro|Notebook não liga/);
  });
  it("never suggests transporting installed systems and conditions remote guidance", () => {
    expect(analyzeLp4Problem("Disjuntor queimado", categories, true)).toMatchObject({guidance:"Avaliação presencial no endereço do cliente."});
    const remote = analyzeLp4Problem("Software lento, backup com internet", categories, true);
    expect(remote).toMatchObject({guidance:expect.stringContaining("Suporte remoto pode ser")});
    const disconnected = analyzeLp4Problem("Software lento, backup sem internet", categories, true);
    expect(disconnected).not.toMatchObject({guidance:expect.stringContaining("Suporte remoto pode ser")});
  });
});
