import { describe, expect, it } from "vitest";
import { categorySlug, extractDeclaredLocation, sanitizeTriageForAI, triageLocally } from "./problem-triage-local";

describe("triagem local sem gateway pago", () => {
  it.each([
    ["Meu notebook não liga e não sei o que fazer", "computadores"],
    ["Preciso formatar Windows no computador", "software"],
    ["O roteador wifi não conecta na internet", "redes"],
    ["Minha impressora de cartucho parou", "impressoras"],
    ["Instalação de câmera de segurança e DVR", "cftv"],
    ["Meu ar condicionado split parou", "climatizacao"],
    ["Trocar tomada e disjuntor", "eletrica"],
  ])("classifica %s", (phrase, category) => {
    expect(triageLocally(phrase).category).toBe(category);
  });

  it("retorna todas quando não há correspondência ao invés de inventar especialidade", () => {
    const result = triageLocally("Preciso de um profissional para serviço não especificado");
    expect(result.category).toBe("Todas");
    expect(result.keywords).toEqual([]);
  });

  it.each(["Meu aparelho não liga", "Minha impressora não liga", "Preciso de impressora e roteador"])(
    "evita inferência indevida: %s", (phrase) => {
      expect(triageLocally(phrase).category).toBe(phrase.includes("Minha impressora") ? "impressoras" : "Todas");
    },
  );

  it("extrai apenas localização explicitamente declarada", () => {
    expect(extractDeclaredLocation("Moro em Curitiba, no bairro Boqueirão, meu notebook não liga"))
      .toEqual({ city: "Curitiba", region: "Boqueirão" });
    expect(extractDeclaredLocation("Meu notebook não liga")).toEqual({ city: "", region: "" });
  });

  it("monta um dossiê conservador sem inventar categoria ou urgência", () => {
    const result = triageLocally("Meu celular travou e não abre os aplicativos");
    expect(result.dossier).toMatchObject({
      equipment: "Celular / smartphone",
      symptoms: ["Travamentos ou congelamentos"],
      urgency: "unknown",
    });
    expect(result.dossier.summary).toContain("Meu celular travou");
    expect(result.dossier.nextStep).toContain("confirmar a modalidade");
  });

  it("só identifica urgência quando o visitante a declara e respeita a negação", () => {
    expect(triageLocally("Meu notebook não liga hoje, é urgente").dossier.urgency).toBe("urgent");
    expect(triageLocally("Pode verificar amanhã").dossier.urgency).toBe("tomorrow");
    expect(triageLocally("Sem pressa, quando puder").dossier.urgency).toBe("flexible");
    expect(triageLocally("Meu notebook não liga, sem urgência").dossier.urgency).toBe("flexible");
    expect(triageLocally("Meu notebook não liga, não é urgente").dossier.urgency).toBe("flexible");
  });

  it("não classifica câmera fotográfica como CFTV", () => {
    expect(triageLocally("Minha câmera fotográfica não liga").dossier.equipment).toBe("Câmera");
    expect(triageLocally("Minha câmera de segurança não grava").dossier.equipment).toBe("CFTV / câmera de segurança");
    expect(triageLocally("Instalar DVR e NVR").dossier.equipment).toBe("CFTV / câmera de segurança");
  });

  it("remove contatos e segredos antes do refinamento opcional por IA", () => {
    const safe = sanitizeTriageForAI("Meu celular travou. WhatsApp (41) 99999-1234, ana@example.com, CPF 123.456.789-00, cartão 4111 1111 1111 1111, Rua das Flores, 123, senha: segredo123, senha de acesso: segredo456");
    expect(safe).toContain("[telefone removido]");
    expect(safe).not.toContain("WhatsApp (");
    expect(safe).toContain("[e-mail removido]");
    expect(safe).toContain("[documento removido]");
    expect(safe).toContain("[dado de acesso removido]");
    expect(safe).toContain("[cartão removido]");
    expect(safe).toContain("[endereço removido]");
    expect(safe).not.toMatch(/99999-1234|ana@example|123\.456\.789-00|4111 1111|Rua das Flores|segredo123|segredo456/);
    expect(triageLocally("Meu celular travou. WhatsApp (41) 99999-1234, ana@example.com").dossier.summary)
      .not.toMatch(/99999-1234|ana@example/);
  });

  it("normaliza rótulos antigos para os slugs ativos", () => {
    expect(categorySlug("Computador")).toBe("computadores");
    expect(categorySlug("Ar-condicionado")).toBe("climatizacao");
    expect(categorySlug("CFTV")).toBe("cftv");
    expect(categorySlug("qualquer-coisa")).toBeNull();
  });
});
