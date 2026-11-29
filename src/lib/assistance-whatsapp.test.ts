import { describe, expect, it } from "vitest";
import { buildSavedLeadWhatsAppUrl } from "./assistance-whatsapp";
import { buildAssistanceLead } from "./assistance-intent";
import { readFileSync } from "node:fs";

const lead = buildAssistanceLead({
  mode: "managed", name: "Ana Teste", email: "ana@example.com",
  service: "CFTV e segurança", when: "Hoje / urgente",
  problem: "Preciso planejar três câmeras na entrada da residência",
  city: "Curitiba", uf: "PR", neighborhood: "Batel",
  sourceGuide: "instalacao-cameras-seguranca-como-planejar",
});
describe("happen-after-save WhatsApp handoff", () => {
  it("gera texto com origem, serviço, urgência, cidade e contato voluntário do cliente", () => {
    expect(lead).toBeTruthy();
    const url = buildSavedLeadWhatsAppUrl(lead!);
    const parsed = new URL(url);
    expect(parsed.hostname).toBe("api.whatsapp.com");
    expect(parsed.searchParams.get("phone")).toBe("5541997452053");
    const text = parsed.searchParams.get("text") || "";
    for (const part of ["Ana Teste", "ana@example.com", "CFTV", "Curitiba", "Batel", "Hoje / urgente", "guias/instalacao-cameras", "registrei"]) {
      expect(text).toContain(part);
    }
    expect(text).not.toContain("payment approved");
  });
  it("não oferece link em artigos nem antes da persistência", () => {
    const article = readFileSync("src/routes/guias.$slug.tsx", "utf8");
    const funnel = readFileSync("src/components/assistance-funnel.tsx", "utf8");
    expect(article).not.toContain("api.whatsapp.com");
    expect(article).not.toContain("wa.me");
    expect(readFileSync("src/components/guide-lead-callout.tsx", "utf8")).toContain("openFreeHelp");
    expect(funnel).toContain("if (requestError) throw requestError;");
    expect(funnel.indexOf("setSavedWhatsAppLead(lead);")).toBeGreaterThan(funnel.indexOf("if (requestError) throw requestError;"));
    expect(funnel).toContain("buildSavedLeadWhatsAppUrl(savedWhatsAppLead)");
    expect(funnel).toContain("Toque em Enviar no WhatsApp");
  });
  it("rejeita entrada incompleta e não confunde consulta com mensagem enviada", () => {
    expect(() => buildSavedLeadWhatsAppUrl({name:"",email:"",subject:"",message:""})).toThrow();
    const url = buildSavedLeadWhatsAppUrl(lead!);
    expect(url).not.toMatch(/status=enviado|delivery=confirmed|contact_entitlement/i);
  });
});


describe("Handoff com e-mail opcional", () => {
  it("contém o protocolo e WhatsApp sem incluir e-mail vazio, nulo ou fictício", () => {
    const onlyPhone = { ...lead!, email:null, whatsapp_e164:"+5541999991234", id:"00000000-0000-4000-8000-000000000001" };
    const message = new URL(buildSavedLeadWhatsAppUrl(onlyPhone)).searchParams.get("text") || "";
    expect(message).toContain("Protocolo: " + onlyPhone.id);
    expect(message).toContain("WhatsApp para retorno: +5541999991234");
    expect(message).not.toContain("E-mail para retorno:");
    expect(() => buildSavedLeadWhatsAppUrl({...onlyPhone,whatsapp_e164:null})).toThrow();
  });
});

it("não transmite atribuição CRM nova ao WhatsApp", () => {
  const record = buildAssistanceLead({mode:"managed",name:"Cliente sintético",email:"teste@example.test",service:"CFTV",when:"Amanhã",problem:"Problema de câmera com gravação",city:"Curitiba",uf:"PR",neighborhood:"",attribution:{sourcePath:"/tecnicos",placement:"directory-results",utmSource:"google",utmCampaign:"eut-campanha"},categorySlug:"cftv",searchModality:"remote"});
  expect(record?.message).toContain("utm_campaign=eut-campanha");
  const handoff = new URL(buildSavedLeadWhatsAppUrl({...record!,id:"78af4122-a5c7-4f2b-8c32-f88bc7899b00"})).searchParams.get("text");
  expect(handoff).toContain("Protocolo: 78af4122-a5c7-4f2b-8c32-f88bc7899b00");
  expect(handoff).toContain("Problema de câmera");
  expect(handoff).not.toMatch(/Contexto interno do CRM|utm_campaign|preferencia_na_busca/);
});
