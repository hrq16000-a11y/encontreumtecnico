import { describe, expect, it } from "vitest";
import { buildAssistanceLead, normalizeAssistanceWhatsApp, assistanceLeadWhatsApp, validAssistanceContact, savedAssistanceWhatsApp } from "./assistance-intent";

const data = { name:"Ana Clienta",email:"ana@example.com",service:"CFTV",when:"Hoje / urgente",problem:"Câmera parou de gravar ontem",city:"Curitiba",uf:"PR",neighborhood:"Batel" };
describe("Funil comercial não concede contato pago",()=>{
  it("classifica solicitação gerenciada sem custo antecipado",()=>{
    const result=buildAssistanceLead({...data,mode:"managed"});
    expect(result?.subject).toContain("Gestão assistida sem antecipação");
    expect(result?.message).toContain("Curitiba");
    expect(result?.message).toContain("Batel");
    expect(JSON.stringify(result)).not.toMatch(/contact_entitlement|phone_e164|card_number/i);
  });
  it("interesse de compra não equivale a pagamento",()=>{
    const result=buildAssistanceLead({...data,mode:"direct"});
    expect(result?.subject).toContain("NÃO PAGO");
    expect(result?.message).toContain("nenhum pagamento efetuado");
  });
  it("mantém referência pública de técnico sem liberar telefone",()=>{
    const id="b190db33-86e1-4cf4-b916-a1f4eac56720";
    const data2=buildAssistanceLead({...data,mode:"direct",technicianId:id,technicianName:"Técnico escolhido"});
    expect(data2?.message).toContain(id);
    expect(data2?.message).toContain("Técnico escolhido");
    expect(JSON.stringify(data2)).not.toMatch(/wa\.me|phone_e164/);
  });
  it("bloqueia dados insuficientes",()=>{
    expect(buildAssistanceLead({...data,mode:"managed",problem:"curto"})).toBeNull();
    expect(buildAssistanceLead({...data,mode:"direct",email:"invalid"})).toBeNull();
  });
});


describe("WhatsApp preferencial na caixa privada", () => {
  it("normaliza DDD brasileiro, rejeita números e texto inválidos", () => {
    expect(normalizeAssistanceWhatsApp("(41) 99999-1234")).toBe("+5541999991234");
    expect(normalizeAssistanceWhatsApp("+55 41 99999-1234")).toBe("+5541999991234");
    expect(normalizeAssistanceWhatsApp("99999-1234")).toBeNull();
    expect(normalizeAssistanceWhatsApp("https://example.com")).toBeNull();
  });
  it("persiste somente a linha dedicada e não interpreta a descrição como contato", () => {
    const lead = buildAssistanceLead({...data,mode:"managed",whatsapp:"(41) 99999-1234"});
    expect(lead && assistanceLeadWhatsApp(lead.message)).toBe("+5541999991234");
    expect(assistanceLeadWhatsApp("Problema: WhatsApp para retorno: +5541999991234")).toBeNull();
    expect(buildAssistanceLead({...data,mode:"managed",whatsapp:"123"})).toBeNull();
  });
});

describe("contexto privado e limites do CRM", () => {
  it("registra contexto canônico, preferência e UTM permitidos sem URLs arbitrárias", () => {
    const lead = buildAssistanceLead({...data,mode:"managed",attribution:{sourcePath:"/tecnicos",placement:"directory-results",utmSource:"google",utmMedium:"cpc",utmCampaign:"eut-cftv-curitiba"},categorySlug:"cftv",serviceSlug:"instalacao-cameras",searchModality:"onsite"});
    expect(lead?.message).toContain("Origem do pedido: /tecnicos");
    expect(lead?.message).toContain("CTA=directory-results");
    expect(lead?.message).toContain("utm_campaign=eut-cftv-curitiba");
    expect(lead?.message).toContain("especialidade=cftv");
    expect(lead?.message).toContain("servico=instalacao-cameras");
    expect(lead?.message).toContain("preferencia_na_busca=onsite");
    expect(Object.keys(lead!)).toEqual(["name","email","whatsapp_e164","subject","message"]);
  });
  it("rejeita origem privada, texto livre na atribuição e códigos inválidos", () => {
    const lead = buildAssistanceLead({...data,mode:"managed",attribution:{sourcePath:"/redefinir-senha/secret",placement:"pessoa@example.com",utmSource:"telefone",utmCampaign:"eut-41999999999"},categorySlug:"nome@email.com",searchModality:"outro"});
    expect(lead?.message).not.toMatch(/secret|pessoa@example|41999999999|nome@email|preferencia_na_busca|Contexto interno do CRM/);
  });
  it("mantém payload válido no limite atual de 3000 caracteres", () => {
    const lead = buildAssistanceLead({...data,mode:"managed",problem:"a".repeat(1400),service:"s".repeat(100),when:"w".repeat(80),city:"c".repeat(80),uf:"PR",neighborhood:"b".repeat(80),technicianName:"n".repeat(100),technicianId:"78af4122-a5c7-4f2b-8c32-f88bc7899b00",attribution:{sourcePath:"/tecnicos/"+"a".repeat(140),placement:"lp4-regional-preview",utmSource:"instagram",utmMedium:"paid_social",utmCampaign:"eut-campanha-"+"c".repeat(25)},categorySlug:"c".repeat(100),serviceSlug:"s".repeat(100),searchModality:"pickup_delivery"});
    expect(lead).toBeTruthy();
    expect(lead!.message.length).toBeLessThanOrEqual(3000);
    expect(lead!.message).toContain("a".repeat(1400));
  });
});

it("aceita email ou WhatsApp, nunca canal ausente ou preenchido incorretamente", () => {
  const base = {...data,mode:"managed" as const};
  expect(buildAssistanceLead({...base,email:" ",whatsapp:"(41) 99999-1234"})).toMatchObject({email:null,whatsapp_e164:"+5541999991234"});
  expect(buildAssistanceLead(base)).toMatchObject({email:data.email,whatsapp_e164:null});
  expect(buildAssistanceLead({...base,whatsapp:"(41) 99999-1234"})).toMatchObject({email:data.email,whatsapp_e164:"+5541999991234"});
  for (const [email,whatsapp] of [["",""],["","123"],["invalid","(41) 99999-1234"],[data.email,"123"],["a".repeat(256)+"@example.test",""]]) {
    expect(validAssistanceContact(email,whatsapp)).toBe(false);
    expect(buildAssistanceLead({...base,email,whatsapp})).toBeNull();
  }
});

it("prioriza o campo estruturado; compatibilidade histórica apenas na linha dedicada", () => {
  const legacy = buildAssistanceLead({...data,mode:"managed",whatsapp:"(41) 99999-1234"})!.message;
  expect(savedAssistanceWhatsApp(legacy,null)).toBe("+5541999991234");
  expect(savedAssistanceWhatsApp(legacy,"+5511999991234")).toBe("+5511999991234");
  expect(savedAssistanceWhatsApp(legacy,"invalid")).toBeNull();
  expect(savedAssistanceWhatsApp("Problema: +5541999991234",null)).toBeNull();
});
