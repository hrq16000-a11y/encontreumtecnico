import { assistanceCrmContext, normalizeAssistanceAttribution, type AssistanceAttribution } from "./assistance-attribution";
export type AssistanceMode = "direct" | "managed";

type LeadFields = {
  mode: AssistanceMode;
  name: string; email: string; whatsapp?: string; service: string; when: string;
  problem: string; city: string; uf: string; neighborhood: string;
  technicianId?: string | undefined; technicianName?: string | undefined;
  sourceGuide?: string | undefined;
  sourcePath?: string | undefined;
  attribution?: AssistanceAttribution | undefined;
  categorySlug?: string | undefined;
  serviceSlug?: string | undefined;
  searchModality?: string | undefined;
  cityIbgeId?: number | null;
  locationSource?: "context" | "ip" | "gps" | "manual";
};

/** Brazilian visitor number, never a technician contact. */
export function normalizeAssistanceWhatsApp(value: string): string | null {
  if (!/^\+?[0-9 ().-]+$/.test(value.trim())) return null;
  const raw = value.replace(/\D/g, "");
  const digits = raw.length === 10 || raw.length === 11 ? "55" + raw : raw;
  return /^55[1-9]{2}[2-9][0-9]{7,8}$/.test(digits) ? "+" + digits : null;
}

/** Read only the dedicated second line emitted by this intake, never arbitrary problem text. */
export function assistanceLeadWhatsApp(message: string): string | null {
  const [header, contact] = message.split("\n", 2);
  if (header !== "Solicitação originada no funil guiado do Encontre um Técnico." || !contact?.startsWith("WhatsApp para retorno: ")) return null;
  return normalizeAssistanceWhatsApp(contact.slice("WhatsApp para retorno: ".length));
}

/** One valid return channel; reject malformed values rather than silently discarding them. */
export function validAssistanceEmail(value: string): boolean {
  const email = value.trim();
  return email.length >= 5 && email.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validAssistanceContact(email: string, whatsapp = ""): boolean {
  const mail = email.trim();
  const phone = whatsapp.trim();
  return Boolean((mail || phone) && (!mail || validAssistanceEmail(mail)) &&
    (!phone || normalizeAssistanceWhatsApp(phone)));
}

/** Prefer the persisted canonical column, only falling back for historical rows. */
export function savedAssistanceWhatsApp(message: string, structured?: string | null): string | null {
  if (structured == null) return assistanceLeadWhatsApp(message);
  return /^\+55[1-9]{2}[2-9][0-9]{7,8}$/.test(structured) ? structured : null;
}

/** Must never grant access, store card data or submit to a technician directly. */
export function buildAssistanceLead(fields: LeadFields) {
  const name = fields.name.trim().slice(0, 100);
  const email = fields.email.trim() || null;
  const service = fields.service.trim().slice(0, 100);
  const issue = fields.problem.trim().slice(0, 1400);
  const phone = fields.whatsapp?.trim() ? normalizeAssistanceWhatsApp(fields.whatsapp) : null;
  if (name.length < 2 || !validAssistanceContact(fields.email, fields.whatsapp) ||
    service.length < 2 || issue.length < 10) return null;
  const location = [fields.neighborhood, fields.city, fields.uf].map(s => s.trim().slice(0, 80)).filter(Boolean).join(" · ");
  const technicianId = typeof fields.technicianId === "string" && /^[0-9a-f-]{36}$/i.test(fields.technicianId) ? fields.technicianId : "";
  const technicianName = typeof fields.technicianName === "string" ? fields.technicianName.replace(/[\r\n<>]/g, " ").trim().slice(0, 100) : "";
  const sourceGuide = typeof fields.sourceGuide === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(fields.sourceGuide) && fields.sourceGuide.length <= 96
    ? fields.sourceGuide : "";
  const attribution = normalizeAssistanceAttribution(fields.attribution ?? { sourcePath: fields.sourcePath });
  const sourcePath = attribution.sourcePath ?? "";
  const crmContext = assistanceCrmContext(attribution, fields.categorySlug, fields.serviceSlug, fields.searchModality);
  const result = {
    name, email, whatsapp_e164: phone,
    subject: ((fields.mode === "managed" ? "Gestão assistida sem antecipação — " : "Interesse em aquisição de contato (NÃO PAGO) — ") + service).slice(0, 150),
    message: [
      "Solicitação originada no funil guiado do Encontre um Técnico.",
      ...(phone ? ["WhatsApp para retorno: " + phone] : []),
      "Modalidade: " + (fields.mode === "managed" ? "Gestão da equipe, sem pagamento antecipado" : "Contato direto, apenas interesse, nenhum pagamento efetuado"),
      "Serviço: " + service,
      ...(sourceGuide ? ["Origem do pedido: Guia público /guias/" + sourceGuide] : sourcePath ? ["Origem do pedido: " + sourcePath] : []),
      "Técnico de interesse: " + (technicianName || "não selecionado") + (technicianId ? " (perfil " + technicianId + ")" : ""),
      "Quando: " + fields.when.trim().slice(0, 80),
      "Localidade aproximada ou informada: " + (location || "não identificada"),
      ...(fields.cityIbgeId && fields.city ? ["Município IBGE: " + fields.cityIbgeId + " · fonte: " + (fields.locationSource || "context")] : []),
      "Problema: " + issue,
      "Status: contato ainda não liberado; esta solicitação não confirma nenhuma compra.",
      ...(crmContext ? [crmContext] : []),
    ].join("\n"),
  };
  // Existing DB constraint: never silently truncate the issue or send a payload too long.
  return Array.from(result.message).length <= 3000 ? result : null;
}

