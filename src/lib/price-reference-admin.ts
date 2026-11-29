import { z } from "zod";
import { BRAZIL_STATES } from "./service-taxonomy";
import { KNOWLEDGE_STATUS, KNOWLEDGE_STATUS_LABELS, knowledgeActions, type KnowledgeAction } from "./editorial-knowledge-admin";

export const PRICE_KINDS = ["service", "displacement", "material"] as const;
export const PRICE_KIND_LABELS = { service: "Serviço técnico", displacement: "Deslocamento", material: "Material/produto" } as const;
export const PRICE_UNITS = ["service","hour","visit","km","item","day","diagnosis","month","m2"] as const;
export const PRICE_UNIT_LABELS = {service:"Serviço",hour:"Hora",visit:"Visita",km:"Quilômetro",item:"Item",day:"Dia",diagnosis:"Diagnóstico",month:"Mês",m2:"m²"} as const;
export const PRICE_MODALITIES = ["onsite_customer","remote","bench_pickup_delivery"] as const;
export const PRICE_MODALITY_LABELS = {onsite_customer:"Presencial no cliente",remote:"Remoto",bench_pickup_delivery:"Bancada com coleta e entrega"} as const;
export const PRICE_COMPLEXITIES = ["basic","intermediate","advanced","unknown","not_applicable"] as const;
export const PRICE_COMPLEXITY_LABELS = {basic:"Básica",intermediate:"Intermediária",advanced:"Avançada",unknown:"Desconhecida",not_applicable:"Não aplicável"} as const;
export const PRICE_URGENCIES = ["standard","urgent","unknown","not_applicable"] as const;
export const PRICE_URGENCY_LABELS = {standard:"Normal",urgent:"Urgente",unknown:"Desconhecida",not_applicable:"Não aplicável"} as const;
export const COMPONENTS = ["labor","materials","travel"] as const;
export const COMPONENT_LABELS = {labor:"Mão de obra",materials:"Materiais",travel:"Deslocamento"} as const;
export { KNOWLEDGE_STATUS_LABELS as PRICE_STATUS_LABELS, KNOWLEDGE_STATUS as PRICE_STATUS, knowledgeActions as priceActions };
export type PriceAction = KnowledgeAction;
const cents = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const rangeSchema = z.object({min_cents:cents,max_cents:cents,reference_cents:cents.nullable().optional(),unit:z.enum(PRICE_UNITS)})
  .refine(a=>a.min_cents<=a.max_cents && (a.reference_cents==null || a.reference_cents>=a.min_cents && a.reference_cents<=a.max_cents));
const payloadSchema = z.object({
  title:z.string(), category_slug:z.string(),service_slug:z.string(),scope:z.enum(["municipality","region"]),
  municipality_id:z.number().int().nullable().optional(),uf:z.string(),region_label:z.string().nullable().optional(),
  modality:z.enum(PRICE_MODALITIES),complexity:z.enum(PRICE_COMPLEXITIES),urgency:z.enum(PRICE_URGENCIES),currency:z.literal("BRL"),
  amount:rangeSchema,composition:z.object({labor:rangeSchema.nullable(),materials:rangeSchema.nullable(),travel:rangeSchema.nullable()}),
  source_org:z.string(),source_url:z.string().nullable().optional(),evidence_ref:z.string().nullable().optional(),
  methodology:z.string().optional(),source_scope:z.string(),observed_on:z.string(),valid_until:z.string(),exposure_intent:z.boolean(),
});
const recordSchema = z.object({id:z.string().uuid(),kind:z.enum(PRICE_KINDS),slug:z.string(),revision:z.number().int().positive(),status:z.enum(KNOWLEDGE_STATUS),action:z.string(),payload:payloadSchema,reason:z.string(),changed_at:z.string(),actor_id:z.string().uuid(),created_at:z.string(),created_by:z.string().uuid()});
export const priceRecordsSchema=z.array(recordSchema);
export const priceWriteResultSchema=z.object({id:z.string().uuid(),revision:z.number().int().positive(),status:z.enum(KNOWLEDGE_STATUS)});
export type PriceRecord=z.infer<typeof recordSchema>;
type Amount=z.infer<typeof rangeSchema>;
type PricePayload=z.infer<typeof payloadSchema>;
export type PriceAmountDraft={min:string;max:string;reference:string;unit:Amount["unit"]|""};
export type PriceDraft={
  kind:PriceRecord["kind"];slug:string;title:string;category_slug:string;service_slug:string;
  scope:"municipality"|"region";municipality_id:string;uf:string;region_label:string;
  modality:PricePayload["modality"]|"";complexity:PricePayload["complexity"]|"";urgency:PricePayload["urgency"]|"";
  amount:PriceAmountDraft;composition:Record<(typeof COMPONENTS)[number],PriceAmountDraft|null>;
  source_org:string;source_url:string;evidence_ref:string;methodology:string;source_scope:string;
  observed_on:string;valid_until:string;exposure_intent:boolean;
};
export const blankAmount=():PriceAmountDraft=>({min:"",max:"",reference:"",unit:""});
export const blankPriceDraft=():PriceDraft=>({kind:"service",slug:"",title:"",category_slug:"",service_slug:"",scope:"municipality",
  municipality_id:"",uf:"",region_label:"",modality:"",complexity:"",urgency:"",amount:blankAmount(),
  composition:{labor:null,materials:null,travel:null},source_org:"",source_url:"",evidence_ref:"",methodology:"",source_scope:"",
  observed_on:"",valid_until:"",exposure_intent:false});
export function centsToInput(value:number):string {
  const s=String(value).padStart(3,"0");
  return s.slice(0,-2)+","+s.slice(-2);
}
export function parseBrl(value:string):number {
  const m=/^(\d{1,14})(?:[,.](\d{1,2}))?$/.exec(value.trim());
  if(!m)throw new Error("Informe o valor em reais, sem separador de milhar, com até duas casas decimais.");
  const n=Number(m[1]+(m[2]??"").padEnd(2,"0"));
  if(!Number.isSafeInteger(n))throw new Error("Valor fora do limite de representação.");
  return n;
}
function amountFromRecord(a:Amount):PriceAmountDraft{
  return {min:centsToInput(a.min_cents),max:centsToInput(a.max_cents),reference:a.reference_cents==null?"":centsToInput(a.reference_cents),unit:a.unit};
}
export function draftFromPriceRecord(record:PriceRecord):PriceDraft{
  const p=record.payload;
  return {...blankPriceDraft(),kind:record.kind,slug:record.slug,title:p.title,category_slug:p.category_slug,service_slug:p.service_slug,
    scope:p.scope,municipality_id:p.municipality_id==null?"":String(p.municipality_id),uf:p.uf,region_label:p.region_label??"",
    modality:p.modality,complexity:p.complexity,urgency:p.urgency,amount:amountFromRecord(p.amount),
    composition:{labor:p.composition.labor?amountFromRecord(p.composition.labor):null,materials:p.composition.materials?amountFromRecord(p.composition.materials):null,travel:p.composition.travel?amountFromRecord(p.composition.travel):null},
    source_org:p.source_org,source_url:p.source_url??"",evidence_ref:p.evidence_ref??"",methodology:p.methodology??"",source_scope:p.source_scope,
    observed_on:p.observed_on,valid_until:p.valid_until,exposure_intent:p.exposure_intent};
}
function amountPayload(a:PriceAmountDraft):Amount {
  if(!a.unit)throw new Error("Selecione a unidade de cada faixa informada.");
  const min_cents=parseBrl(a.min),max_cents=parseBrl(a.max),reference_cents=a.reference.trim()?parseBrl(a.reference):null;
  if(min_cents>max_cents||(reference_cents!=null&&(reference_cents<min_cents||reference_cents>max_cents)))throw new Error("Confira os limites da faixa e seu valor de referência.");
  return {min_cents,max_cents,reference_cents,unit:a.unit};
}
function isDate(s:string){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
  const d=new Date(s+"T00:00:00Z");
  return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===s&&!s.startsWith("0000");
}
function todayInBrazil(){
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
  return ["year","month","day"].map(t=>parts.find(p=>p.type===t)?.value??"").join("-");
}
export function priceWriteArgs(d:PriceDraft,record:PriceRecord|null,action:PriceAction,reason:string){
  if(reason.trim().length<8||reason.trim().length>400)throw new Error("Informe o motivo da alteração (8 a 400 caracteres).");
  if(record?!knowledgeActions(record.status).includes(action):action!=="create")throw new Error("Ação não disponível neste estado.");
  if(!record&&(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.slug.trim())||d.slug.trim().length<3||d.slug.trim().length>120))throw new Error("Informe um slug válido (3 a 120 caracteres).");
  let payload:PricePayload|null=null;
  if(action==="create"||action==="save"){
    if([d.title,d.category_slug,d.service_slug,d.source_org,d.source_scope,d.methodology].some(s=>!s.trim()||s.trim().length>1000))throw new Error("Informe título, catálogo, organização, escopo e método da fonte.");
    if(!BRAZIL_STATES.some(uf=>uf===d.uf)||d.scope==="municipality"&&!/^\d{7}$/.test(d.municipality_id)||d.scope==="region"&&(!d.region_label.trim()||d.region_label.trim().length>1000))throw new Error("Confirme UF e município IBGE ou região explícita.");
    if(!d.modality||!d.complexity||!d.urgency)throw new Error("Selecione modalidade, complexidade e urgência.");
    const url=d.source_url.trim(),evidence=d.evidence_ref.trim();
    if((!url&&!evidence)||url.length>1000||url&&!/^https:\/\/[A-Za-z0-9][A-Za-z0-9.-]*(:443)?(\/[A-Za-z0-9._~/%+-]*)?$/.test(url)||evidence&&!/^[A-Za-z0-9][A-Za-z0-9._:-]{2,119}$/.test(evidence))throw new Error("Informe uma fonte HTTPS sem query, credenciais ou fragmento, ou código opaco de evidência.");
    if(!isDate(d.observed_on)||!isDate(d.valid_until)||d.observed_on>todayInBrazil()||d.valid_until<d.observed_on)throw new Error("Confira as datas de observação e vigência.");
    if(d.kind!=="service"&&d.exposure_intent)throw new Error("Somente referências de serviço podem ter intenção de exposição futura.");
    payload={title:d.title.trim(),category_slug:d.category_slug,service_slug:d.service_slug,scope:d.scope,uf:d.uf,
      municipality_id:d.scope==="municipality"?Number(d.municipality_id):null,region_label:d.scope==="region"?d.region_label.trim():null,
      modality:d.modality,complexity:d.complexity,urgency:d.urgency,currency:"BRL",amount:amountPayload(d.amount),
      composition:{labor:d.composition.labor?amountPayload(d.composition.labor):null,materials:d.composition.materials?amountPayload(d.composition.materials):null,travel:d.composition.travel?amountPayload(d.composition.travel):null},
      source_org:d.source_org.trim(),source_url:url||null,evidence_ref:evidence||null,source_scope:d.source_scope.trim(),methodology:d.methodology.trim(),
      observed_on:d.observed_on,valid_until:d.valid_until,exposure_intent:d.exposure_intent};
    if(new TextEncoder().encode(JSON.stringify(payload)).length>16384)throw new Error("Referência excede o limite de armazenamento.");
  }
  return {p_reference_id:record?.id??null,p_expected_revision:record?.revision??0,p_kind:record?null:d.kind,p_slug:record?null:d.slug.trim(),p_action:action,p_payload:payload,p_reason:reason.trim()};
}
export function priceError(code?:string){
  if(code==="40001")return "Revisão desatualizada. Preserve as alterações e recarregue a ficha antes de tentar novamente.";
  if(code==="42501")return "Acesso negado. Confirme a sessão de administrador com e-mail confirmado.";
  if(code==="23505")return "Já existe referência desse tipo com o mesmo slug.";
  if(code==="22023"||code==="23514")return "Referência ou transição inválida. Confira catálogo, valores, fonte e validade.";
  return "Não foi possível concluir a operação. Confira a conexão e as permissões.";
}
