import { timingSafeEqual } from "node:crypto";
import { assistanceProtocol, normalizeAssistanceAttribution, CRM_CONTEXT_PREFIX } from "./assistance-attribution";
import { isValidAssistanceEmail, savedAssistanceWhatsApp } from "./assistance-intent";

export const CRM_SHEETS_PATH = "/api/internal/crm-sheets";
export const CRM_SHEETS_HEADER = [
  "ID do pedido", "Projeto", "Criado em", "Atualizado em", "Origem/CTA", "Etapa",
  "Serviço", "Descrição", "Urgência", "Município IBGE", "Município", "UF", "Bairro",
  "Fonte da região", "WhatsApp do visitante", "E-mail (opcional)", "Nome", "Consentimento/versão",
  "Situação do pedido", "WhatsApp aberto em", "Recebimento confirmado", "Sincronização",
  "Último erro", "Referência privada de evidência",
] as const;
const GUIDED = "Solicitação originada no funil guiado do Encontre um Técnico.";
const STATUS = "\nStatus: contato ainda não liberado; esta solicitação não confirma nenhuma compra.";
const PAGE = 100;
// Same code-point bound as buildAssistanceLead and contact_messages.
const MAX_CANONICAL_MESSAGE = 3000;
const TOKEN = /^[0-9a-f]{64}$/i;

export type CrmContact = {
  id: string; created_at: string; updated_at: string; name: string;
  email: string | null; whatsapp_e164: string | null; message: string; status: string;
};
type PageQuery = { from: string; asOf: string; afterId: string | null; limit: number };
type LoadPage = (query: PageQuery) => Promise<CrmContact[]>;
type Env = Record<string, string | undefined>;
const timestamp = (s: unknown): string | null => {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(s)) return null;
  const d = new Date(s);
  return Number.isFinite(d.getTime()) ? d.toISOString() : null;
};
function safeText(value: string, max: number): string {
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max);
}

/** Only known guided requests; no raw message, technician identity, arbitrary referrer,
 * evidence links, coordinates, or inferred consent/delivery. Destination is private.
 * Unknown data is blank; the bank remains canonical. */
export function projectCrmSheetRow(row: CrmContact): string[] | null {
  const id = assistanceProtocol(row.id);
  // Reject oversized/noncanonical messages rather than silently exporting a partial dossier.
  if (row.message.length > MAX_CANONICAL_MESSAGE * 2 || Array.from(row.message).length > MAX_CANONICAL_MESSAGE) return null;
  if (!id || !row.message.startsWith(GUIDED + "\n") || !["nova", "respondida", "arquivada"].includes(row.status)) return null;
  const split = row.message.indexOf("\nProblema: ");
  const stop = row.message.lastIndexOf(STATUS);
  if (split < 0 || stop <= split) return null;
  const tail = row.message.slice(stop + STATUS.length);
  if (tail && (!tail.startsWith("\n" + CRM_CONTEXT_PREFIX) || tail.slice(1).includes("\n"))) return null;
  const prefix = row.message.slice(0, split).split("\n");
  const field = (label: string) => {
    const found = prefix.filter((line) => line.startsWith(label));
    return found.length === 1 ? safeText(found[0].slice(label.length), 160) : "";
  };
  // The canonical body can contain both the 1,400-character issue and a structured
  // dossier. The input is already bounded in code points; do not clip the dossier.
  const description = safeText(row.message.slice(split + "\nProblema: ".length, stop), MAX_CANONICAL_MESSAGE * 2)
    .replace(/\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g, "[contato omitido]")
    .replace(/\b(?:senha|password|token|c[oó]digo de acesso)\s*(?:[:=]|é|são)\s*[^\s,;]+/gi, "[dado de acesso omitido]")
    .replace(/\b(?:rua|avenida|av\.?|travessa|tv\.?|alameda|rodovia|estrada|praça|praca)\s+[^,\n;]{2,80},?\s*(?:n[ºo\.]?\s*)?\d{1,6}\b/gi, "[endereço omitido]")
    .replace(/\b(?:\d[ -]?){13,19}\b/g, value => value.replace(/\D/g, "").length >= 13 ? "[cartão omitido]" : value)
    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, "[número omitido]")
    .replace(/(?:\+?55[\s.-]?)?(?:\(?[1-9]\d\)?[\s.-]?)?[2-9]\d{3,4}[\s.-]?\d{4}\b/g, "[número omitido]");
  const service = field("Serviço: ");
  if (description.length < 10 || !service) return null;
  const path = field("Origem do pedido: ").replace(/^Guia público /, "");
  const cta = tail.slice(("\n" + CRM_CONTEXT_PREFIX).length).split(" · ").find((part) => part.startsWith("CTA="))?.slice(4) ?? "";
  const attribution = normalizeAssistanceAttribution({ sourcePath: path, placement: cta });
  const ibge = field("Município IBGE: ").match(/^(\d{7}) · fonte: (context|ip|gps|manual)$/);
  const location = field("Localidade aproximada ou informada: ").split(" · ");
  const states = /^(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)$/;
  const uf = ibge && location.length >= 2 && location.length <= 3 && states.test(location[location.length - 1]) ? location[location.length - 1] : "";
  const place = (v: string) => /^[\p{L}\p{M} .'-]{2,80}$/u.test(v) ? v : "";
  const city = uf ? place(location[location.length - 2]) : "";
  const neighborhood = city && location.length === 3 ? place(location[0]) : "";
  const phone = savedAssistanceWhatsApp(row.message, row.whatsapp_e164) ?? "";
  const email = row.email && isValidAssistanceEmail(row.email) ? row.email : "";
  if (!phone && !email) return null;
  return [id, "Encontre um Técnico", row.created_at, row.updated_at,
    [attribution.sourcePath, attribution.placement].filter(Boolean).join(" · "), "Pedido registrado",
    service, description, field("Quando: "), city && ibge ? ibge[1] : "", city, city ? uf : "", neighborhood,
    city && ibge ? ibge[2] : "", phone, email, safeText(row.name, 100), "", row.status, "", "", "", "", ""];
}
function json(status: number, value: unknown): Response {
  return new Response(JSON.stringify(value), {
    status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow", "X-Content-Type-Options": "nosniff", Vary: "Authorization" },
  });
}
const hidden = () => json(404, { ok: false });
async function readContactPage(query: PageQuery): Promise<CrmContact[]> {
  const { supabaseAdmin } = await import("../integrations/supabase/client.server");
  let q = supabaseAdmin.from("contact_messages")
    .select("id,created_at,updated_at,name,email,whatsapp_e164,message,status")
    .gte("created_at", query.from).lte("created_at", query.asOf)
    .like("message", GUIDED + "%").order("id", { ascending: true }).limit(query.limit);
  if (query.afterId) q = q.gt("id", query.afterId);
  const { data, error } = await q;
  if (error || !data) throw new Error("CRM_READ_FAILED");
  return data;
}

/** Server-only read: explicit production opt-in, per-integration bearer (never a
 * Supabase service role), explicit cutoff, bounded pagination. No PII in errors.
 * The sole writer is the bound Google Apps Script; this never writes the database. */
export async function handleCrmSheetsPull(
  request: Request, env: Env = process.env, loadPage: LoadPage = readContactPage, now = new Date(),
): Promise<Response> {
  const url = new URL(request.url);
  const secret = env.EUT_CRM_SHEETS_PULL_TOKEN ?? "";
  const from = timestamp(env.EUT_CRM_SHEETS_MIN_CREATED_AT);
  if (url.pathname !== CRM_SHEETS_PATH || url.search || request.method !== "POST" ||
      url.hostname !== "www.encontreumtecnico.com.br" || env.VERCEL_ENV !== "production" ||
      env.EUT_CRM_SHEETS_PULL_ENABLED !== "true" || !TOKEN.test(secret) || !from) return hidden();
  const supplied = request.headers.get("authorization") ?? "";
  if (!/^Bearer [0-9a-f]{64}$/i.test(supplied) ||
      !timingSafeEqual(Buffer.from(supplied.slice(7), "utf8"), Buffer.from(secret, "utf8"))) return hidden();
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return json(400, { ok: false });
  try {
    const raw = await request.text();
    if (raw.length > 2048) return json(400, { ok: false });
    const body: unknown = JSON.parse(raw);
    if (!body || typeof body !== "object" || Array.isArray(body)) return json(400, { ok: false });
    const value = body as Record<string, unknown>;
    if (Object.keys(value).some((k) => !["asOf", "afterId"].includes(k))) return json(400, { ok: false });
    const asOf = value.asOf === undefined || value.asOf === null ? now.toISOString() : timestamp(value.asOf);
    const afterId = value.afterId === undefined || value.afterId === null ? null : typeof value.afterId === "string" ? assistanceProtocol(value.afterId) : null;
    if (!asOf || asOf > now.toISOString() || asOf < from || (value.afterId != null && (!afterId || value.asOf == null))) return json(400, { ok: false });
    const data = await loadPage({ from, asOf, afterId, limit: PAGE + 1 });
    if (data.length > PAGE + 1 || data.some((r, i) => !assistanceProtocol(r.id) || (i ? r.id <= data[i - 1].id : afterId && r.id <= afterId))) throw new Error("CRM_INVALID_PAGE");
    const batch = data.slice(0, PAGE);
    const rows = batch.map(projectCrmSheetRow).filter((r): r is string[] => r !== null);
    const hasMore = data.length > PAGE;
    return json(200, { ok: true, version: 1, asOf, rows, skipped: batch.length - rows.length,
      nextAfterId: hasMore ? batch[batch.length - 1].id : null });
  } catch {
    return json(503, { ok: false, error: "CRM_UNAVAILABLE" });
  }
}
