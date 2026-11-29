import { z } from "zod";
import type { EditorialKnowledgeRecord } from "./editorial-knowledge";

export const KNOWLEDGE_KINDS = ["guide", "article", "problem", "symptom", "solution", "faq", "preventive_guidance", "hiring_criterion", "source"] as const;
export const KNOWLEDGE_KIND_LABELS: Record<(typeof KNOWLEDGE_KINDS)[number], string> = {
  guide: "Guia", article: "Artigo", problem: "Problema", symptom: "Sintoma", solution: "Solução", faq: "Pergunta frequente", preventive_guidance: "Prevenção", hiring_criterion: "Critério de contratação", source: "Fonte",
};
export const KNOWLEDGE_STATUS = ["draft", "in_review", "approved", "archived"] as const;
export const KNOWLEDGE_STATUS_LABELS: Record<(typeof KNOWLEDGE_STATUS)[number], string> = {
  draft: "Rascunho", in_review: "Em revisão", approved: "Aprovado internamente", archived: "Arquivado",
};
export type KnowledgeAction = "create" | "save" | "review" | "approve" | "archive" | "reopen";
const payloadSchema = z.object({
  title: z.string(), summary: z.string(), body: z.string().optional(),
  category_slug: z.string().nullable().optional(), source_url: z.string().nullable().optional(),
  source_note: z.string().nullable().optional(), seo_title: z.string().nullable().optional(), seo_description: z.string().nullable().optional(),
});
const recordSchema = z.object({
  id: z.string().uuid(), kind: z.enum(KNOWLEDGE_KINDS), slug: z.string(),
  revision: z.number().int().positive(), status: z.enum(KNOWLEDGE_STATUS), action: z.string(),
  payload: payloadSchema, reason: z.string(), changed_at: z.string(), actor_id: z.string().uuid(),
});
export type KnowledgeRecord = z.infer<typeof recordSchema>;
export const knowledgeRecordsSchema = z.array(recordSchema);
export const knowledgeWriteResultSchema = z.object({id: z.string().uuid(), revision: z.number().int().positive(), status: z.enum(KNOWLEDGE_STATUS)});
export type KnowledgeDraft = {
  kind: KnowledgeRecord["kind"]; slug: string; title: string; summary: string; body: string;
  category_slug: string; source_url: string; source_note: string; seo_title: string; seo_description: string;
};
export function blankKnowledgeDraft(): KnowledgeDraft {
  return {kind:"guide",slug:"",title:"",summary:"",body:"",category_slug:"",source_url:"",source_note:"",seo_title:"",seo_description:""};
}
export function draftFromKnowledgeRecord(record: KnowledgeRecord): KnowledgeDraft {
  return { ...blankKnowledgeDraft(), kind: record.kind, slug: record.slug,
    title: record.payload.title, summary: record.payload.summary, body: record.payload.body ?? "",
    category_slug: record.payload.category_slug ?? "", source_url: record.payload.source_url ?? "",
    source_note: record.payload.source_note ?? "", seo_title: record.payload.seo_title ?? "", seo_description: record.payload.seo_description ?? "" };
}
export function draftFromExistingGuide(record: EditorialKnowledgeRecord): KnowledgeDraft {
  const {guide,faqs}=record;
  return {...blankKnowledgeDraft(),slug:guide.slug,title:guide.title,summary:guide.description,
    category_slug:guide.categorySlug, source_note: `Conteúdo editorial existente: ${record.sourcePath}; referência ${record.canonicalPath}.`,
    body:[guide.introduction,...guide.sections.flatMap(s=>[s.heading,...s.paragraphs,...(s.checklist??[]).map(c=>`- ${c}`)]),guide.finalAdvice,
      ...(faqs.length?["Perguntas frequentes",...faqs.flatMap(f=>[f.question,f.answer])]:[])].join("\n\n")};
}
export function knowledgeActions(status: KnowledgeRecord["status"]): readonly KnowledgeAction[] {
  if(status==="draft") return ["save","review","archive"];
  if(status==="in_review") return ["approve","reopen","archive"];
  if(status==="approved") return ["reopen","archive"];
  return ["reopen"];
}
export function knowledgeWriteArgs(draft: KnowledgeDraft, record: KnowledgeRecord|null, action: KnowledgeAction, reason: string) {
  if (reason.trim().length < 8 || reason.trim().length > 400) throw new Error("Informe o motivo da alteração (8 a 400 caracteres).");
  if (record ? !knowledgeActions(record.status).includes(action) : action !== "create") throw new Error("Ação não disponível neste estado.");
  const modifying = action === "create" || action === "save";
  const slug=draft.slug.trim();
  if (!record && (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length<3 || slug.length>120)) throw new Error("Informe um slug válido (3 a 120 caracteres, minúsculas, números e hífens).");
  if (modifying && (draft.title.trim().length<3 || draft.title.length>160 || !draft.summary.trim() || draft.summary.length>500 || !draft.body.trim() || draft.body.length>30000)) throw new Error("Informe título, resumo e corpo respeitando seus limites.");
  const payload = modifying ? {title:draft.title.trim(),summary:draft.summary.trim(),body:draft.body,
    category_slug:draft.category_slug.trim()||null,source_url:draft.source_url.trim()||null,source_note:draft.source_note.trim()||null,
    seo_title:draft.seo_title.trim()||null,seo_description:draft.seo_description.trim()||null} : null;
  return {p_entry_id:record?.id??null,p_expected_revision:record?.revision??0,p_kind:record?null:draft.kind,p_slug:record?null:slug,
    p_action:action,p_payload:payload,p_reason:reason.trim()};
}
export function knowledgeError(code?: string): string {
  if(code==="40001") return "Revisão desatualizada. Copie as alterações que deseja manter e recarregue o registro antes de tentar novamente.";
  if(code==="42501") return "Acesso negado. Confirme que sua sessão é de administrador com e-mail confirmado.";
  if(code==="23505") return "Já existe um conteúdo desse tipo com o mesmo slug.";
  if(code==="22023" || code==="23514") return "Dados editoriais ou transição inválidos. Confira o formulário, categoria e fonte.";
  return "Não foi possível concluir a operação. Tente novamente após conferir sua conexão e permissões.";
}
