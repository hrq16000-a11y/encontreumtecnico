import { describe, expect, it } from "vitest";
import { captureAssistanceAttribution, assistanceProtocol, assistanceWhatsAppDetails } from "./assistance-attribution";

describe("atribuição mínima do atendimento", () => {
  it("aceita somente parâmetros identificáveis do portal e não carrega o restante da URL", () => {
    expect(captureAssistanceAttribution("/tecnicos","floating-help","?utm_source=Google&utm_medium=cpc&utm_campaign=eut-redes-curitiba&telefone=41999999999&gclid=secreto"))
      .toEqual({sourcePath:"/tecnicos",placement:"floating-help",utmSource:"google",utmMedium:"cpc",utmCampaign:"eut-redes-curitiba"});
    expect(captureAssistanceAttribution("/redefinir-senha/token","arbitrario","?utm_source=google&utm_source=facebook&utm_medium=pessoa%40email.com&utm_campaign=eut-41999999999")).toEqual({});
  });
  it("retém CTA da LP4 e UTM permitida, não texto arbitrário", () => {
    expect(captureAssistanceAttribution("/lp4","lp4-console-busca","?utm_source=google&utm_medium=organic&utm_campaign=eut-busca&problema=privado"))
      .toEqual({sourcePath:"/lp4",placement:"lp4-console-busca",utmSource:"google",utmMedium:"organic",utmCampaign:"eut-busca"});
  });
  it("aceita o protocolo inteiro sem buscar por prefixo", () => {
    expect(assistanceProtocol("78AF4122-A5C7-4F2B-8C32-F88BC7899B00")).toBe("78af4122-a5c7-4f2b-8c32-f88bc7899b00");
    expect(assistanceProtocol("78af4122")).toBeNull();
    expect(assistanceProtocol("a".repeat(36))).toBeNull();
  });
  it("preserva mensagens legadas sem metadados privados", () => {
    expect(assistanceWhatsAppDetails("Descrição do pedido\nStatus: exemplo")).toBe("Descrição do pedido\nStatus: exemplo");
  });
});
