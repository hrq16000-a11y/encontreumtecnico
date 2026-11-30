import { describe, expect, it } from "vitest";
import { buildAssistanceLead, normalizeAssistanceWhatsApp, assistanceLeadWhatsApp } from "./assistance-intent";

const data = { name:"Ana Clienta",email:"ana@example.com",service:"CFTV",when:"Hoje / urgente",problem:"Câmera parou de gravar ontem",city:"Curitiba",uf:"PR",neighborhood:"Batel" };
describe("Funil comercial não concede contato pago",()=>{
  it("classifica solicitação gerenciada sem custo antecipado",()=>{
    const result=buildAssistanceLead({...data,mode:"managed"});
    expect(result?.subject).toContain("Gestão assistida sem antecipação");
    expect(result?.message).toContain("Curitiba");
    expect(result?.message).toContain("Batel");
    expect(JSON.stringify(result)).not.toMatch(/contact_entitlement|phone_e164|card_number/i);
  });
  it("inclui o dossiê orientativo no registro privado sem mudar o schema",()=>{
    const lead=buildAssistanceLead({
      ...data,mode:"managed",
      triageDossier:{
        summary:"Celular com travamentos que impedem abrir aplicativos.",
        equipment:"Celular / smartphone",
        symptoms:["Travamentos ou congelamentos"],
        urgency:"unknown",
        nextStep:"A equipe vai revisar o relato e confirmar a modalidade adequada.",
      },
      modalityGuidance:"A modalidade será confirmada pela equipe.",
    });
    expect(lead?.message).toContain("Dossiê inicial da triagem");
    expect(lead?.message).toContain("Equipamento identificado: Celular / smartphone");
    expect(lead?.message).toContain("Urgência: A combinar — não informado");
    expect(Object.keys(lead!)).toEqual(["name","email","whatsapp_e164","subject","message"]);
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

describe("Contrato de retorno por pelo menos um canal", () => {
  it("registra WhatsApp como coluna privada sem inventar e-mail", () => {
    const lead = buildAssistanceLead({...data, mode:"managed", email:"", whatsapp:"(41) 99999-1234"});
    expect(lead?.email).toBeNull();
    expect(lead?.whatsapp_e164).toBe("+5541999991234");
    expect(lead?.message).toContain("WhatsApp para retorno: +5541999991234");
  });
  it("aceita e-mail como alternativa e rejeita ausência ou contato malformado", () => {
    expect(buildAssistanceLead({...data,mode:"managed"})?.whatsapp_e164).toBeNull();
    expect(buildAssistanceLead({...data,mode:"managed",email:"",whatsapp:""})).toBeNull();
    expect(buildAssistanceLead({...data,mode:"managed",email:"invalido",whatsapp:"41999991234"})).toBeNull();
    expect(buildAssistanceLead({...data,mode:"managed",email:"",whatsapp:"9999"})).toBeNull();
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


describe("detalhes declarados do dossiê oficial", () => {
  const dossier = {summary:"Impressora não imprime.",equipment:"Impressora",symptoms:["Falha de impressão"],urgency:"unknown" as const,nextStep:"Revisar relato."};
  const problem = "Minha impressora Epson L3250 não imprime; erro: E-01; contexto: empresa.";
  it("registra os detalhes separados só quando o fluxo oficial opta por eles", () => {
    const legacy = buildAssistanceLead({...data,mode:"managed",problem,triageDossier:dossier})!;
    const lead = buildAssistanceLead({...data,mode:"managed",problem,triageDossier:dossier,includeDeclaredTriageDetails:true})!;
    expect(legacy.message).not.toContain("Marca relatada:");
    expect(lead.message).toContain("Marca relatada: Epson");
    expect(lead.message).toContain("Modelo relatado: L3250");
    expect(lead.message).toContain("Erro relatado: E-01");
    expect(lead.message).toContain("Contexto relatado: Empresarial");
    expect(lead.message).toContain(problem);
    expect(Object.keys(lead)).toEqual(Object.keys(legacy));
  });
  it("não torna inválido um registro válido próximo ao limite canônico", () => {
    const filled = {...data,mode:"managed" as const,service:"s".repeat(100),when:"w".repeat(80),city:"c".repeat(80),neighborhood:"b".repeat(80),
      technicianName:"n".repeat(100),technicianId:"78af4122-a5c7-4f2b-8c32-f88bc7899b00",
      triageDossier:{...dossier,summary:"x".repeat(180),equipment:"y".repeat(180),symptoms:Array(4).fill("z".repeat(180)),nextStep:"q".repeat(180)}};
    const minimum = buildAssistanceLead({...filled,problem:problem+"; a"})!;
    const padding = 2970 - Array.from(minimum.message).length;
    const text = problem+"; "+"a".repeat(padding+1);
    expect(text.length).toBeLessThanOrEqual(1400);
    const original = buildAssistanceLead({...filled,problem:text})!;
    expect(Array.from(original.message).length).toBe(2970);
    expect(buildAssistanceLead({...filled,problem:text,includeDeclaredTriageDetails:true})?.message).toBe(original.message);
  });
});
