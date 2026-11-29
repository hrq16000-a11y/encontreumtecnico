import { useEffect, useRef, useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { SearchableChoice } from "@/components/ui/searchable-choice";
import { useMunicipalities } from "@/hooks/use-municipalities";
import { BRAZIL_STATES, BRAZIL_STATE_NAMES } from "@/lib/service-taxonomy";
import { normalizeChoice, type ChoiceOption } from "@/lib/searchable-options";
import { blankAmount, blankPriceDraft, centsToInput, draftFromPriceRecord, priceActions, priceError, priceRecordsSchema, priceWriteArgs, priceWriteResultSchema, PRICE_KINDS, PRICE_KIND_LABELS, PRICE_STATUS, PRICE_STATUS_LABELS, PRICE_UNITS, PRICE_UNIT_LABELS, PRICE_MODALITIES, PRICE_MODALITY_LABELS, PRICE_COMPLEXITIES, PRICE_COMPLEXITY_LABELS, PRICE_URGENCIES, PRICE_URGENCY_LABELS, COMPONENTS, COMPONENT_LABELS, type PriceAction, type PriceAmountDraft, type PriceDraft, type PriceRecord } from "@/lib/price-reference-admin";

const db=supabase as unknown as SupabaseClient;
const PAGE=20;
const field="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const button="min-h-11 rounded-lg border border-input px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";
const primary=button+" bg-primary text-primary-foreground";
const label="block min-w-0 text-sm";
const actionsLabel:Record<PriceAction,string>={create:"Cadastrar referência",save:"Salvar revisão",review:"Enviar para revisão",approve:"Aprovar internamente",archive:"Arquivar",reopen:"Reabrir rascunho"};
const states:ChoiceOption[]=BRAZIL_STATES.map(uf=>({value:uf,label:BRAZIL_STATE_NAMES[uf]??uf,detail:uf}));
type Category={slug:string;label:string};
type Service=Category&{category_slug:string};
function options<T extends string>(values:readonly T[],labels:Record<T,string>){return values.map(value=><option key={value} value={value}>{labels[value]}</option>);}
function AmountFields({prefix,value,onChange}:{prefix:string;value:PriceAmountDraft;onChange:(v:PriceAmountDraft)=>void}){
  return <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
    <label className={label}>{prefix} · mínimo (R$)<input className={field} inputMode="decimal" maxLength={17} value={value.min} onChange={e=>onChange({...value,min:e.target.value})}/></label>
    <label className={label}>{prefix} · máximo (R$)<input className={field} inputMode="decimal" maxLength={17} value={value.max} onChange={e=>onChange({...value,max:e.target.value})}/></label>
    <label className={label}>{prefix} · referência (opcional)<input className={field} inputMode="decimal" maxLength={17} value={value.reference} onChange={e=>onChange({...value,reference:e.target.value})}/></label>
    <label className={label}>{prefix} · unidade<select className={field} value={value.unit} onChange={e=>onChange({...value,unit:e.target.value as PriceAmountDraft["unit"]})}><option value="">Selecione</option>{options(PRICE_UNITS,PRICE_UNIT_LABELS)}</select></label>
  </div>;
}
function ChoiceField({id,title,value,choices,onChange,editable,loading=false}:{id:string;title:string;value:string;choices:ChoiceOption[];onChange:(v:string)=>void;editable:boolean;loading?:boolean}){
  const selected=choices.find(c=>c.value===value);
  return <div className="min-w-0"><label className="text-sm" htmlFor={id}>{title}</label>
    {editable&&!loading?<SearchableChoice id={id} value={value} options={choices} onChange={onChange} className={field} placeholder="Digite e confirme uma opção"/>:<input id={id} className={field} readOnly disabled value={selected?.label??value} placeholder={loading?"Carregando…":"Não informado"}/>}
    {editable&&!loading&&value&&!selected&&<p className="mt-1 break-words text-xs text-muted-foreground">Identificador anterior: {value}. Confirme uma opção válida para salvar.</p>}
  </div>;
}

export function AdminPriceReferences(){
  const [rows,setRows]=useState<PriceRecord[]>([]),[categories,setCategories]=useState<Category[]>([]),[services,setServices]=useState<Service[]>([]);
  const [catalogLoading,setCatalogLoading]=useState(true),[catalogError,setCatalogError]=useState(false),[catalogRetry,setCatalogRetry]=useState(0);
  const [offset,setOffset]=useState(0),[more,setMore]=useState(false),[refresh,setRefresh]=useState(0),[loading,setLoading]=useState(true),[listError,setListError]=useState("");
  const [query,setQuery]=useState(""),[kindFilter,setKindFilter]=useState(""),[statusFilter,setStatusFilter]=useState("");
  const [mode,setMode]=useState<"list"|"new"|"detail">("list"),[current,setCurrent]=useState<PriceRecord|null>(null),[draft,setDraft]=useState<PriceDraft>(blankPriceDraft);
  const [history,setHistory]=useState<PriceRecord[]>([]),[historyMore,setHistoryMore]=useState(false),[historyOffset,setHistoryOffset]=useState(PAGE);
  const [reason,setReason]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(""),[uncertain,setUncertain]=useState(false);
  const lock=useRef(false),active=useRef(true),heading=useRef<HTMLHeadingElement>(null),listHeading=useRef<HTMLHeadingElement>(null);
  const cities=useMunicipalities(mode!=="list"&&draft.scope==="municipality"?draft.uf:"");
  useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  useEffect(()=>{
    let live=true;setLoading(true);setListError("");
    void(async()=>{try{
      const {data,error:failure}=await db.rpc("eut_admin_price_reference_read",{p_reference_id:null,p_limit:PAGE+1,p_offset:offset});
      if(!live)return;
      if(failure)throw new Error(priceError(failure.code));
      const parsed=priceRecordsSchema.safeParse(data);
      if(!parsed.success)throw new Error("Resposta de referências inválida.");
      setRows(parsed.data.slice(0,PAGE));setMore(parsed.data.length>PAGE);
    }catch(e){if(live){setRows([]);setMore(false);setListError(e instanceof Error?e.message:priceError());}}
    finally{if(live)setLoading(false);}})();
    return()=>{live=false;};
  },[offset,refresh]);
  useEffect(()=>{
    if(mode==="list")return;
    let live=true;setCatalogLoading(true);setCatalogError(false);
    void(async()=>{try{
      // Only read the canonical active catalogs. Paginate to avoid truncating Supabase results.
      async function catalog<T>(table:string,columns:string):Promise<T[]>{
        const result:T[]=[];
        for(let from=0;;from+=500){
          const {data,error:failure}=await db.from(table).select(columns).eq("active",true).order("slug").range(from,from+499);
          if(failure||!Array.isArray(data))throw new Error("Catálogo indisponível.");
          result.push(...(data as unknown as T[]));
          if(data.length<500)return result;
        }
      }
      const [c,s]=await Promise.all([catalog<Category>("eut_service_categories","slug,label"),catalog<Service>("eut_service_types","slug,label,category_slug")]);
      if(live){setCategories(c);setServices(s);}
    }catch{if(live){setCategories([]);setServices([]);setCatalogError(true);}}
    finally{if(live)setCatalogLoading(false);}})();
    return()=>{live=false;};
  },[mode,catalogRetry]);
  useEffect(()=>{if(mode!=="list")heading.current?.focus();},[mode]);
  const change=<K extends keyof PriceDraft>(key:K,value:PriceDraft[K])=>setDraft(old=>({...old,[key]:value}));
  const categoriesOptions=categories.map(c=>({value:c.slug,label:c.label,detail:c.slug}));
  const servicesOptions=services.filter(s=>s.category_slug===draft.category_slug).map(s=>({value:s.slug,label:s.label,detail:s.slug}));
  const cityOptions=cities.cities.map(c=>({value:String(c.id),label:c.name,detail:c.uf,keywords:String(c.id)}));
  function newDraft(){setMode("new");setCurrent(null);setDraft(blankPriceDraft());setHistory([]);setReason("");setUncertain(false);setError("");setMessage("");}
  async function readHistory(id:string,start=0){
    const {data,error:failure}=await db.rpc("eut_admin_price_reference_read",{p_reference_id:id,p_limit:PAGE+1,p_offset:start});
    if(failure)throw new Error(priceError(failure.code));
    const parsed=priceRecordsSchema.safeParse(data);
    if(!parsed.success||parsed.data.some(r=>r.id!==id||!r.payload.methodology||(!r.payload.source_url&&!r.payload.evidence_ref)))throw new Error("Histórico de referências inválido.");
    return parsed.data;
  }
  function applyHistory(records:PriceRecord[]){
    const latest=records[0];if(!latest)throw new Error("Referência não encontrada ou sem permissão.");
    setCurrent(latest);setDraft(draftFromPriceRecord(latest));setHistory(records.slice(0,PAGE));setHistoryMore(records.length>PAGE);setHistoryOffset(PAGE);setMode("detail");setReason("");setUncertain(false);
  }
  async function openDetail(id:string){
    if(lock.current)return;lock.current=true;setBusy(true);setError("");setMessage("");
    try{const records=await readHistory(id);if(active.current)applyHistory(records);}
    catch(e){if(active.current)setError(e instanceof Error?e.message:priceError());}
    finally{lock.current=false;if(active.current)setBusy(false);}
  }
  async function moreHistory(){
    if(!current||lock.current)return;lock.current=true;setBusy(true);setError("");
    try{const records=await readHistory(current.id,historyOffset);if(active.current){setHistory(old=>[...old,...records.slice(0,PAGE).filter(r=>!old.some(x=>x.revision===r.revision))]);setHistoryMore(records.length>PAGE);setHistoryOffset(n=>n+PAGE);}}
    catch(e){if(active.current)setError(e instanceof Error?e.message:priceError());}
    finally{lock.current=false;if(active.current)setBusy(false);}
  }
  async function write(action:PriceAction){
    if(lock.current||uncertain)return;
    let args:ReturnType<typeof priceWriteArgs>;
    try{
      if(action==="create"||action==="save"){
        if(catalogLoading||catalogError||!categoriesOptions.some(c=>c.value===draft.category_slug)||!servicesOptions.some(s=>s.value===draft.service_slug))throw new Error("Confirme categoria e serviço no catálogo ativo.");
        if(draft.scope==="municipality"&&(cities.loading||cities.error||!cityOptions.some(c=>c.value===draft.municipality_id)))throw new Error("Confirme um município IBGE da UF selecionada.");
      }
      args=priceWriteArgs(draft,current,action,reason);
    }catch(e){setError(e instanceof Error?e.message:priceError());return;}
    lock.current=true;setBusy(true);setError("");setMessage("");
    try{
      const {data,error:failure}=await db.rpc("eut_admin_price_reference_write",args);
      if(!active.current)return;
      if(failure){
        setError(priceError(failure.code));
        // Uncertain transport failures must not enable a duplicate write.
        if(!["40001","42501","23505","22023","23514"].includes(failure.code??""))setUncertain(true);
        return;
      }
      const parsed=priceWriteResultSchema.safeParse(data);
      const expected:Record<PriceAction,PriceRecord["status"]>={create:"draft",save:"draft",review:"in_review",approve:"approved",archive:"archived",reopen:"draft"};
      if(!parsed.success||(current&&parsed.data.id!==current.id)||parsed.data.revision!==args.p_expected_revision+1||parsed.data.status!==expected[action]){setUncertain(true);setError("Gravação não confirmada. Recarregue a lista antes de repetir.");return;}
      setRefresh(n=>n+1);setMessage("Revisão registrada. Nenhum preço foi publicado.");
      try{const records=await readHistory(parsed.data.id);if(active.current)applyHistory(records);}
      catch{if(active.current){setMode("list");setCurrent(null);setError("Gravação confirmada, mas a ficha não recarregou. Consulte a lista novamente.");}}
    }catch{if(active.current){setUncertain(true);setError("Gravação não confirmada. Recarregue a lista antes de repetir.");}}
    finally{lock.current=false;if(active.current)setBusy(false);}
  }
  const editable=mode==="new"||current?.status==="draft";
  const changed=current?JSON.stringify(draft)!==JSON.stringify(draftFromPriceRecord(current)):JSON.stringify(draft)!==JSON.stringify(blankPriceDraft());
  const actions=current?priceActions(current.status):["create"] as const;
  const filtered=rows.filter(r=>(!kindFilter||r.kind===kindFilter)&&(!statusFilter||r.status===statusFilter)&&normalizeChoice([r.payload.title,r.slug,r.payload.category_slug,r.payload.service_slug,r.payload.uf,r.payload.region_label??"",String(r.payload.municipality_id??"")].join(" ")).includes(normalizeChoice(query)));
  const back=()=>{if((changed||reason.trim())&&!window.confirm("Descartar as alterações ainda não gravadas?"))return;setMode("list");setCurrent(null);setError("");setMessage("");setUncertain(false);setRefresh(n=>n+1);listHeading.current?.focus();};
  function submit(e:FormEvent){e.preventDefault();if(editable)void write(mode==="new"?"create":"save");}
  return <section id="admin-precos" aria-labelledby="price-heading" className="my-6 min-w-0 scroll-mt-24 rounded-xl border border-border p-4 sm:p-5">
    <h2 id="price-heading" ref={listHeading} tabIndex={-1} className="text-xl font-bold text-foreground outline-none">Referências reais de preços</h2>
    <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">Base privada de evidências. Referências não são a tarifa de indicação do portal, não são orçamento definitivo e não são publicadas pela aprovação interna.</p>
    {message&&<p role="status" className="mt-3 rounded-lg border border-primary/30 p-3 text-sm">{message}</p>}
    {error&&<p role="alert" className="mt-3 rounded-lg border border-destructive/30 p-3 text-sm text-destructive">{error}</p>}
    {uncertain&&<p className="mt-2 text-sm">Antes de uma nova tentativa, preserve os dados do formulário e volte à lista para conferir o registro.</p>}
    {mode==="list"?<>
      <div className="mt-4 flex flex-wrap gap-2"><button type="button" className={primary} disabled={busy||loading||!!listError} onClick={newDraft}>Nova referência</button><button type="button" className={button} disabled={loading||busy} onClick={()=>setRefresh(n=>n+1)}>Atualizar referências</button></div>
      <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-3">
        <label className={label}>Buscar nesta página<input className={field} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Título, serviço, UF ou IBGE"/></label>
        <label className={label}>Tipo nesta página<select className={field} value={kindFilter} onChange={e=>setKindFilter(e.target.value)}><option value="">Todos</option>{options(PRICE_KINDS,PRICE_KIND_LABELS)}</select></label>
        <label className={label}>Estado da revisão nesta página<select className={field} value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="">Todos</option>{options(PRICE_STATUS,PRICE_STATUS_LABELS)}</select></label>
      </div>
      {loading?<p role="status" className="mt-4 text-sm">Carregando referências…</p>:listError?<p role="alert" className="mt-4 text-sm text-destructive">{listError}</p>:rows.length===0?<p className="mt-4 text-sm text-muted-foreground">Nenhuma referência persistida nesta página.</p>:filtered.length===0?<p className="mt-4 text-sm text-muted-foreground">Nenhuma referência corresponde aos filtros desta página.</p>:<ul aria-label="Referências de preços" className="mt-4 divide-y divide-border">{filtered.map(r=><li key={r.id} className="flex min-w-0 flex-wrap items-center justify-between gap-3 py-3"><div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{r.payload.title}</p><p className="mt-1 break-words text-xs text-muted-foreground">{PRICE_KIND_LABELS[r.kind]} · {r.payload.service_slug} · {r.payload.uf} · {PRICE_STATUS_LABELS[r.status]} · rev. {r.revision}</p><p className="mt-1 break-words text-sm">R$ {centsToInput(r.payload.amount.min_cents)} a R$ {centsToInput(r.payload.amount.max_cents)} / {PRICE_UNIT_LABELS[r.payload.amount.unit]} · validade {r.payload.valid_until}</p></div><button type="button" className={button} disabled={busy} onClick={()=>void openDetail(r.id)}>Abrir referência</button></li>)}</ul>}
      <div className="mt-3 flex flex-wrap items-center gap-2"><button type="button" className={button} disabled={offset===0||loading||busy} onClick={()=>setOffset(n=>Math.max(0,n-PAGE))}>Anterior</button><span className="text-xs text-muted-foreground">Página {offset/PAGE+1} · filtros locais</span><button type="button" className={button} disabled={!more||loading||busy||offset>=100000} onClick={()=>setOffset(n=>n+PAGE)}>Próxima</button></div>
    </>:<>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2"><h3 ref={heading} tabIndex={-1} className="text-lg font-semibold outline-none">{mode==="new"?"Nova referência privada":`Ficha de preço · revisão ${current?.revision??""}`}</h3><button type="button" className={button} disabled={busy} onClick={back}>Voltar às referências</button></div>
      {current&&<p className="mt-2 text-sm font-semibold">{PRICE_STATUS_LABELS[current.status]}</p>}
      <form onSubmit={submit} className="mt-4 space-y-4">
        <fieldset disabled={busy||!editable||uncertain} className="min-w-0 space-y-4 disabled:opacity-80">
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <label className={label}>Tipo de referência<select className={field} disabled={!!current} value={draft.kind} onChange={e=>setDraft(old=>({...old,kind:e.target.value as PriceDraft["kind"],exposure_intent:false}))}>{options(PRICE_KINDS,PRICE_KIND_LABELS)}</select></label>
            <label className={label}>Slug<input className={field} disabled={!!current} maxLength={120} value={draft.slug} onChange={e=>change("slug",e.target.value)}/></label>
          </div>
          <label className={label}>Título da referência<input className={field} maxLength={1000} value={draft.title} onChange={e=>change("title",e.target.value)}/></label>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <ChoiceField id="price-category" title="Categoria" value={draft.category_slug} choices={categoriesOptions} editable={editable&&!busy&&!uncertain} loading={catalogLoading} onChange={v=>setDraft(old=>({...old,category_slug:v,service_slug:""}))}/>
            <ChoiceField id="price-service" title="Serviço / especialidade" value={draft.service_slug} choices={servicesOptions} editable={editable&&!busy&&!uncertain} loading={catalogLoading} onChange={v=>change("service_slug",v)}/>
          </div>
          {catalogError&&<div className="flex flex-wrap items-center gap-2"><p className="text-sm text-destructive">Catálogo indisponível. Salvar requer seleção válida.</p><button type="button" className={button} onClick={()=>setCatalogRetry(n=>n+1)}>Tentar catálogo novamente</button></div>}
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <label className={label}>Abrangência<select className={field} value={draft.scope} onChange={e=>setDraft(old=>({...old,scope:e.target.value as PriceDraft["scope"],municipality_id:"",region_label:""}))}><option value="municipality">Município IBGE</option><option value="region">Região explícita na UF</option></select></label>
            <ChoiceField id="price-uf" title="Estado (UF)" value={draft.uf} choices={states} editable={editable&&!busy&&!uncertain} onChange={v=>setDraft(old=>({...old,uf:v,municipality_id:"",region_label:""}))}/>
            {draft.scope==="municipality"?<ChoiceField id="price-city" title="Município IBGE" value={draft.municipality_id} choices={cityOptions} editable={editable&&!busy&&!uncertain&&!!draft.uf} loading={cities.loading} onChange={v=>change("municipality_id",v)}/>:<label className={label}>Nome e limites da região<input className={field} maxLength={1000} value={draft.region_label} onChange={e=>change("region_label",e.target.value)}/></label>}
          </div>
          {draft.scope==="municipality"&&cities.error&&<div className="flex flex-wrap gap-2"><p className="text-sm text-destructive">Municípios indisponíveis. Não é possível inferir ou digitar um IBGE.</p><button type="button" className={button} onClick={cities.retry}>Recarregar municípios</button></div>}
          <div className="grid min-w-0 gap-3 sm:grid-cols-3">
            <label className={label}>Modalidade<select className={field} value={draft.modality} onChange={e=>change("modality",e.target.value as PriceDraft["modality"])}><option value="">Selecione</option>{options(PRICE_MODALITIES,PRICE_MODALITY_LABELS)}</select></label>
            <label className={label}>Complexidade<select className={field} value={draft.complexity} onChange={e=>change("complexity",e.target.value as PriceDraft["complexity"])}><option value="">Selecione</option>{options(PRICE_COMPLEXITIES,PRICE_COMPLEXITY_LABELS)}</select></label>
            <label className={label}>Urgência<select className={field} value={draft.urgency} onChange={e=>change("urgency",e.target.value as PriceDraft["urgency"])}><option value="">Selecione</option>{options(PRICE_URGENCIES,PRICE_URGENCY_LABELS)}</select></label>
          </div>
          <div className="min-w-0 rounded-lg border border-border p-3"><h4 className="font-semibold">Faixa principal em BRL</h4><p className="mb-3 mt-1 text-xs text-muted-foreground">Informe reais e centavos sem separador de milhar. Zero somente se comprovado pela fonte.</p><AmountFields prefix="Faixa" value={draft.amount} onChange={v=>change("amount",v)}/></div>
          <div className="min-w-0 rounded-lg border border-border p-3"><h4 className="font-semibold">Composição da referência</h4><p className="mt-1 text-xs text-muted-foreground">Unidades podem ser diferentes. Componentes desconhecidos ficam sem valor; não são somados automaticamente.</p>
            {COMPONENTS.map(k=><div key={k} className="mt-3 min-w-0 border-t border-border pt-3"><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={draft.composition[k]!==null} onChange={e=>setDraft(old=>({...old,composition:{...old.composition,[k]:e.target.checked?blankAmount():null}}))}/> {COMPONENT_LABELS[k]} · faixa informada</label>{draft.composition[k]?<AmountFields prefix={COMPONENT_LABELS[k]} value={draft.composition[k]!} onChange={v=>setDraft(old=>({...old,composition:{...old.composition,[k]:v}}))}/>:<p className="text-xs text-muted-foreground">Desconhecido / não informado</p>}</div>)}
          </div>
          <div className="min-w-0 rounded-lg border border-border p-3 space-y-3"><h4 className="font-semibold">Fonte e vigência</h4><p className="text-xs text-muted-foreground">Não inclua contatos, dados individuais de clientes, segredos ou arquivos privados.</p>
            {([["source_org","Organização / fonte"],["source_url","URL HTTPS sem parâmetros (opcional)"],["evidence_ref","Código opaco de evidência (opcional)"],["source_scope","Escopo da evidência"],["methodology","Método de levantamento"]] as const).map(([k,l])=><label className={label} key={k}>{l}<input className={field} maxLength={k==="evidence_ref"?120:1000} value={draft[k]} onChange={e=>change(k,e.target.value)}/></label>)}
            <div className="grid min-w-0 gap-3 sm:grid-cols-2"><label className={label}>Data de observação<input type="date" className={field} value={draft.observed_on} onChange={e=>change("observed_on",e.target.value)}/></label><label className={label}>Válida até<input type="date" className={field} value={draft.valid_until} onChange={e=>change("valid_until",e.target.value)}/></label></div>
          </div>
          {draft.kind==="service"&&<label className="flex min-h-11 items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={draft.exposure_intent} onChange={e=>change("exposure_intent",e.target.checked)}/> Registrar intenção de exposição futura; exige revisão, fonte suficiente e etapa própria. Não publica preço.</label>}
        </fieldset>
        <label className={label}>Motivo da alteração<textarea className={field} rows={2} maxLength={400} disabled={busy||uncertain} value={reason} onChange={e=>setReason(e.target.value)}/></label>
        <div className="flex flex-wrap gap-2">{actions.map(a=>a==="create"||a==="save"?<button key={a} type="submit" className={primary} disabled={busy||uncertain||catalogLoading||catalogError}>{actionsLabel[a]}</button>:<button key={a} type="button" className={button} disabled={busy||uncertain||(editable&&changed)} onClick={()=>void write(a)}>{actionsLabel[a]}</button>)}</div>
        {editable&&current&&changed&&<p className="text-xs text-muted-foreground">Salve ou descarte as edições antes de alterar o estado.</p>}
      </form>
      {current&&<details className="mt-5 min-w-0 rounded-lg border border-border p-3"><summary className="cursor-pointer text-sm font-semibold">Histórico de revisões de preço</summary><ul className="mt-3 space-y-3">{history.map(r=><li key={r.revision} className="min-w-0 border-t border-border pt-2"><p className="text-sm font-semibold">Revisão {r.revision} · {PRICE_STATUS_LABELS[r.status]} · {r.action}</p><p className="mt-1 break-words text-xs text-muted-foreground">{new Date(r.changed_at).toLocaleString("pt-BR")} · {r.reason}</p><p className="mt-1 break-words text-xs">Autor: {r.actor_id}</p><details className="mt-2"><summary className="cursor-pointer text-xs font-medium">Snapshot desta revisão</summary><pre className="mt-2 max-w-full whitespace-pre-wrap break-all text-xs">{JSON.stringify(r.payload,null,2)}</pre></details></li>)}</ul>{historyMore&&<button type="button" className={button+" mt-3"} disabled={busy} onClick={()=>void moreHistory()}>Mais revisões</button>}</details>}
    </>}
  </section>;
}
