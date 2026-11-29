import { useEffect, useRef, useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { listEditorialKnowledge } from "@/lib/editorial-knowledge";
import { blankKnowledgeDraft, draftFromExistingGuide, draftFromKnowledgeRecord, knowledgeActions, knowledgeError, knowledgeRecordsSchema, knowledgeWriteArgs, knowledgeWriteResultSchema, KNOWLEDGE_KINDS, KNOWLEDGE_KIND_LABELS, KNOWLEDGE_STATUS_LABELS, type KnowledgeAction, type KnowledgeDraft, type KnowledgeRecord } from "@/lib/editorial-knowledge-admin";

const db = supabase as unknown as SupabaseClient;
const PAGE=20;
const field="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const button="min-h-11 rounded-lg border border-input px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";
const primary=button+" bg-primary text-primary-foreground";
const actionLabels:Record<KnowledgeAction,string>={create:"Cadastrar rascunho",save:"Salvar revisão",review:"Enviar para revisão",approve:"Aprovar internamente",archive:"Arquivar",reopen:"Reabrir rascunho"};
const existingGuides=listEditorialKnowledge();
type Category={slug:string;label:string};

export function AdminEditorialKnowledge() {
  const [rows,setRows]=useState<KnowledgeRecord[]>([]);
  const [categories,setCategories]=useState<Category[]>([]);
  const [categoryError,setCategoryError]=useState(false);
  const [offset,setOffset]=useState(0);
  const [more,setMore]=useState(false);
  const [refresh,setRefresh]=useState(0);
  const [loading,setLoading]=useState(true);
  const [listError,setListError]=useState("");
  const [mode,setMode]=useState<"list"|"new"|"detail">("list");
  const [current,setCurrent]=useState<KnowledgeRecord|null>(null);
  const [history,setHistory]=useState<KnowledgeRecord[]>([]);
  const [historyMore,setHistoryMore]=useState(false);
  const [historyOffset,setHistoryOffset]=useState(PAGE);
  const [draft,setDraft]=useState<KnowledgeDraft>(blankKnowledgeDraft);
  const [reason,setReason]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const lock=useRef(false);
  const active=useRef(true);
  const editorHeading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  useEffect(()=>{
    let live=true;
    setLoading(true);setListError("");
    void (async()=>{try {
      const {data,error:failure}=await db.rpc("eut_admin_knowledge_read",{p_entry_id:null,p_limit:PAGE+1,p_offset:offset});
      if(!live)return;
      if(failure){setRows([]);setMore(false);setListError(knowledgeError(failure.code));return;}
      const parsed=knowledgeRecordsSchema.safeParse(data);
      if(!parsed.success){setRows([]);setMore(false);setListError("Resposta editorial inválida.");return;}
      setRows(parsed.data.slice(0,PAGE));setMore(parsed.data.length>PAGE);
    } catch {if(live){setRows([]);setMore(false);setListError(knowledgeError());}}
    finally {if(live)setLoading(false);}})();
    return()=>{live=false;};
  },[offset,refresh]);
  useEffect(()=>{
    let live=true;
    void (async()=>{try{
      const {data,error:failure}=await db.from("eut_service_categories").select("slug,label").order("label");
      if(!live)return;
      if(failure){setCategoryError(true);return;}
      setCategories((data??[]) as Category[]);
    }catch{if(live)setCategoryError(true);}})();
    return()=>{live=false;};
  },[]);
  useEffect(()=>{if(mode!=="list")editorHeading.current?.focus();},[mode]);
  function startNew(value=blankKnowledgeDraft()){
    setCurrent(null);setHistory([]);setReason("");setDraft(value);setMode("new");setError("");setMessage("");
  }
  async function readHistory(id:string,start=0){
    const {data,error:failure}=await db.rpc("eut_admin_knowledge_read",{p_entry_id:id,p_limit:PAGE+1,p_offset:start});
    if(failure)throw new Error(knowledgeError(failure.code));
    const parsed=knowledgeRecordsSchema.safeParse(data);
    if(!parsed.success||parsed.data.some(r=>r.id!==id||r.payload.body===undefined))throw new Error("Histórico editorial inválido.");
    return parsed.data;
  }
  function applyHistory(records:KnowledgeRecord[]){
    const latest=records[0];if(!latest)throw new Error("Registro não encontrado ou sem permissão.");
    setCurrent(latest);setDraft(draftFromKnowledgeRecord(latest));setHistory(records.slice(0,PAGE));setHistoryMore(records.length>PAGE);setHistoryOffset(PAGE);setMode("detail");setReason("");
  }
  async function openDetail(id:string){
    if(lock.current)return;lock.current=true;setBusy(true);setError("");setMessage("");
    try {const records=await readHistory(id);if(active.current)applyHistory(records);}
    catch(e){if(active.current)setError(e instanceof Error?e.message:knowledgeError());}
    finally{lock.current=false;if(active.current)setBusy(false);}
  }
  async function moreHistory(){
    if(!current||lock.current)return;lock.current=true;setBusy(true);setError("");
    try{const records=await readHistory(current.id,historyOffset);if(active.current){
      setHistory(old=>[...old,...records.slice(0,PAGE).filter(r=>!old.some(x=>x.revision===r.revision))]);setHistoryMore(records.length>PAGE);setHistoryOffset(n=>n+PAGE);}}
    catch(e){if(active.current)setError(e instanceof Error?e.message:knowledgeError());}
    finally{lock.current=false;if(active.current)setBusy(false);}
  }
  async function write(action:KnowledgeAction){
    if(lock.current)return;let args:ReturnType<typeof knowledgeWriteArgs>;
    try{args=knowledgeWriteArgs(draft,current,action,reason);}catch(e){setError(e instanceof Error?e.message:knowledgeError());return;}
    lock.current=true;setBusy(true);setError("");setMessage("");
    try{
      const {data,error:failure}=await db.rpc("eut_admin_knowledge_write",args);
      if(!active.current)return;
      if(failure){setError(knowledgeError(failure.code));return;}
      const parsed=knowledgeWriteResultSchema.safeParse(data);
      const expectedStatus:Record<KnowledgeAction,KnowledgeRecord["status"]>={create:"draft",save:"draft",review:"in_review",approve:"approved",archive:"archived",reopen:"draft"};
      if(!parsed.success||(current&&parsed.data.id!==current.id)||parsed.data.revision!==args.p_expected_revision+1||parsed.data.status!==expectedStatus[action]){setError("Resposta de gravação não confirmada. Recarregue a lista antes de repetir.");return;}
      setRefresh(n=>n+1);setMessage("Revisão gravada no banco. Nenhum conteúdo publicado no site.");
      try{const records=await readHistory(parsed.data.id);if(active.current)applyHistory(records);}
      catch{if(active.current){setMode("list");setCurrent(null);setError("A gravação foi confirmada, mas a ficha não recarregou. Consulte a lista novamente.");}}
    }catch{if(active.current)setError("Não foi possível confirmar a gravação. Recarregue a lista antes de repetir.");}
    finally{lock.current=false;if(active.current)setBusy(false);}
  }
  const actions=current?knowledgeActions(current.status):["create"] as const;
  const editable=mode==="new"||current?.status==="draft";
  const dirty=reason.trim()!==""||(mode==="new"?JSON.stringify(draft)!==JSON.stringify(blankKnowledgeDraft()):current?JSON.stringify(draft)!==JSON.stringify(draftFromKnowledgeRecord(current)):false);
  function back(){if(dirty&&!window.confirm("Descartar as alterações ainda não gravadas?"))return;setMode("list");setCurrent(null);setError("");setMessage("");}
  function submit(e:FormEvent){e.preventDefault();if(editable)void write(mode==="new"?"create":"save");}
  function change<K extends keyof KnowledgeDraft>(key:K,value:KnowledgeDraft[K]){setDraft(prev=>({...prev,[key]:value}));}
  return <section id="admin-conhecimento" aria-labelledby="editorial-knowledge-heading" className="my-6 min-w-0 scroll-mt-24 rounded-xl border border-border p-4 sm:p-5">
    <h2 id="editorial-knowledge-heading" className="text-xl font-bold text-foreground">Conhecimento editorial</h2>
    <p className="mt-2 text-sm leading-6 text-muted-foreground">Rascunhos privados, revisões e fontes para a base de conhecimento. Aprovação interna não publica páginas.</p>
    {message&&<p role="status" className="mt-3 rounded-lg border border-primary/30 p-3 text-sm">{message}</p>}
    {error&&<p role="alert" className="mt-3 rounded-lg border border-destructive/30 p-3 text-sm text-destructive">{error}</p>}
    {mode==="list"?<>
      <div className="mt-4 flex flex-wrap gap-2"><button type="button" className={primary} disabled={busy||!!listError||loading} onClick={()=>startNew()}>Novo conteúdo</button><button type="button" className={button} disabled={loading||busy} onClick={()=>setRefresh(n=>n+1)}>Atualizar lista</button></div>
      <details className="mt-4 min-w-0 rounded-lg border border-border p-3"><summary className="cursor-pointer text-sm font-semibold">Guias existentes ({existingGuides.length}) — copiar como rascunho</summary>
        <p className="mt-2 text-xs text-muted-foreground">A cópia é manual e não altera o guia público. Confira a categoria antes de cadastrar.</p>
        <ul className="mt-2 space-y-2">{existingGuides.map(item=><li key={item.id} className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-border pt-2"><span className="min-w-0 flex-1 break-words text-sm">{item.guide.title}</span><button type="button" className={button} disabled={busy||!!listError||loading} onClick={()=>startNew(draftFromExistingGuide(item))}>Copiar como rascunho</button></li>)}</ul>
      </details>
      {loading?<p role="status" className="mt-4 text-sm">Carregando registros…</p>:listError?<p role="alert" className="mt-4 text-sm text-destructive">{listError}</p>:rows.length===0?<p className="mt-4 text-sm text-muted-foreground">Nenhum registro persistido nesta página.</p>:<ul aria-label="Conteúdos editoriais" className="mt-4 divide-y divide-border">{rows.map(row=><li key={row.id} className="flex min-w-0 flex-wrap items-center justify-between gap-3 py-3"><div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{row.payload.title}</p><p className="mt-1 break-words text-xs text-muted-foreground">{KNOWLEDGE_KIND_LABELS[row.kind]} · {KNOWLEDGE_STATUS_LABELS[row.status]} · revisão {row.revision}</p></div><button type="button" className={button} disabled={busy} onClick={()=>void openDetail(row.id)}>Abrir ficha</button></li>)}</ul>}
      <div className="mt-3 flex flex-wrap items-center gap-2"><button type="button" className={button} disabled={offset===0||loading||busy} onClick={()=>setOffset(n=>Math.max(0,n-PAGE))}>Anterior</button><span className="text-xs text-muted-foreground">Página {offset/PAGE+1}</span><button type="button" className={button} disabled={!more||loading||busy||offset>=100000} onClick={()=>setOffset(n=>n+PAGE)}>Próxima</button></div>
    </>:<>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2"><h3 ref={editorHeading} tabIndex={-1} className="text-lg font-semibold outline-none">{mode==="new"?"Novo rascunho":`Editar ficha · revisão ${current?.revision??""}`}</h3><button type="button" className={button} disabled={busy} onClick={back}>Voltar à lista</button></div>
      {current&&<p className="mt-2 text-sm font-medium">{KNOWLEDGE_STATUS_LABELS[current.status]}</p>}
      <form onSubmit={submit} className="mt-4 space-y-4">
        <fieldset disabled={busy||!editable} className="min-w-0 space-y-3 disabled:opacity-80">
          <div className="grid min-w-0 gap-3 sm:grid-cols-2"><label className="min-w-0 text-sm">Tipo<select className={field} disabled={!!current} value={draft.kind} onChange={e=>change("kind",e.target.value as KnowledgeDraft["kind"])}>{KNOWLEDGE_KINDS.map(k=><option key={k} value={k}>{KNOWLEDGE_KIND_LABELS[k]}</option>)}</select></label><label className="min-w-0 text-sm">Slug<input className={field} disabled={!!current} value={draft.slug} onChange={e=>change("slug",e.target.value)} maxLength={120} required/></label></div>
          <label className="block text-sm">Título<input className={field} value={draft.title} onChange={e=>change("title",e.target.value)} maxLength={160} required/></label>
          <label className="block text-sm">Resumo<textarea className={field} value={draft.summary} onChange={e=>change("summary",e.target.value)} maxLength={500} rows={3} required/></label>
          <label className="block text-sm">Conteúdo editorial<textarea className={field} value={draft.body} onChange={e=>change("body",e.target.value)} maxLength={30000} rows={10} required/></label>
          <label className="block text-sm">Categoria (opcional)<input className={field} list="knowledge-category-options" value={draft.category_slug} onChange={e=>change("category_slug",e.target.value)} maxLength={120} placeholder="Digite o slug ou selecione"/><datalist id="knowledge-category-options">{categories.map(c=><option key={c.slug} value={c.slug}>{c.label}</option>)}</datalist></label>
          {categoryError&&<p className="text-xs text-muted-foreground">Catálogo indisponível; a categoria informada será validada no servidor.</p>}
          <label className="block text-sm">Fonte HTTPS (opcional)<input type="url" className={field} value={draft.source_url} onChange={e=>change("source_url",e.target.value)} maxLength={2048}/></label>
          <label className="block text-sm">Nota de fonte (opcional)<textarea className={field} value={draft.source_note} onChange={e=>change("source_note",e.target.value)} maxLength={500} rows={2}/></label>
          <details className="rounded-lg border border-border p-3"><summary className="cursor-pointer text-sm font-semibold">Metadados SEO (opcionais)</summary><label className="mt-3 block text-sm">Título SEO<input className={field} value={draft.seo_title} onChange={e=>change("seo_title",e.target.value)} maxLength={160}/></label><label className="mt-3 block text-sm">Descrição SEO<textarea className={field} value={draft.seo_description} onChange={e=>change("seo_description",e.target.value)} maxLength={320} rows={2}/></label></details>
        </fieldset>
        <label className="block text-sm">Motivo da alteração<textarea className={field} disabled={busy} value={reason} onChange={e=>setReason(e.target.value)} minLength={8} maxLength={400} required rows={2}/></label>
        <div className="flex flex-wrap gap-2">{actions.map(action=>action==="create"||action==="save"?<button key={action} type="submit" className={primary} disabled={busy}>{actionLabels[action]}</button>:<button key={action} type="button" className={button} disabled={busy||(editable&&!!current&&JSON.stringify(draft)!==JSON.stringify(draftFromKnowledgeRecord(current)))} onClick={()=>void write(action)}>{actionLabels[action]}</button>)}</div>
        {editable&&current&&JSON.stringify(draft)!==JSON.stringify(draftFromKnowledgeRecord(current))&&<p className="text-xs text-muted-foreground">Salve as edições antes de alterar o estado.</p>}
      </form>
      {current&&<details className="mt-5 min-w-0 rounded-lg border border-border p-3"><summary className="cursor-pointer font-semibold text-sm">Histórico de revisões</summary><ul className="mt-3 space-y-3">{history.map(record=><li key={record.revision} className="min-w-0 border-t border-border pt-2"><p className="text-sm font-semibold">Revisão {record.revision} · {KNOWLEDGE_STATUS_LABELS[record.status]}</p><p className="mt-1 break-words text-xs text-muted-foreground">{new Date(record.changed_at).toLocaleString("pt-BR")} · {record.reason}</p><details className="mt-2"><summary className="cursor-pointer text-xs font-medium">Conteúdo desta revisão</summary><p className="mt-2 break-words text-sm font-medium">{record.payload.title}</p><p className="mt-2 whitespace-pre-wrap break-words text-xs">{record.payload.body}</p></details></li>)}</ul>{historyMore&&<button type="button" className={button+" mt-3"} disabled={busy} onClick={()=>void moreHistory()}>Mais revisões</button>}</details>}
    </>}
  </section>;
}
