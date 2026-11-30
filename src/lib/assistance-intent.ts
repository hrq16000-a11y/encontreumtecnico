import type { TriageDossier } from "./problem-triage-local";
import { declaredTriageRows } from "./triage-declared-details";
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
  triageDossier?: TriageDossier | undefined;
  /** Only the official Home prepared flow opts into extra declared details. */
  includeDeclaredTriageDetails?: boolean | undefined;
  modalityGuidance?: string | undefined;
};

/** Brazilian visitor number, not a technician contact and never a substitute e-mail. */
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

/** Syntax only: no claim of ownership, delivery or WhatsApp account verification. */
export function isValidAssistanceEmail(value: string): boolean {
  const email = value.trim();
  return email.length >= 5 && email.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function normalizeAssistanceContact(email: string, whatsapp?: string): {email: string | null; whatsapp_e164: string | null} | null {
  const emailValue = email.trim();
  const phoneValue = whatsapp?.trim() || "";
  const phone = phoneValue ? normalizeAssistanceWhatsApp(phoneValue) : null;
  if ((emailValue && !isValidAssistanceEmail(emailValue)) || (phoneValue && !phone) || (!emailValue && !phone)) return null;
  return { email: emailValue || null, whatsapp_e164: phone };
}

/** Structured number first; legacy dedicated line only for old records. */
export function savedAssistanceWhatsApp(message: string, structured?: string | null): string | null {
  return structured ? normalizeAssistanceWhatsApp(structured) : assistanceLeadWhatsApp(message);
}

/** Must never grant access, store card data or submit to a technician directly. */
export function buildAssistanceLead(fields: LeadFields) {
  const name = fields.name.trim().slice(0, 100);
  const contact = normalizeAssistanceContact(fields.email, fields.whatsapp);
  const service = fields.service.trim().slice(0, 100);
  const issue = fields.problem.trim().slice(0, 1400);
  if (name.length < 2 || !contact || service.length < 2 || issue.length < 10) return null;
  const phone = contact.whatsapp_e164;
  const location = [fields.neighborhood, fields.city, fields.uf].map(s => s.trim().slice(0, 80)).filter(Boolean).join(" · ");
  const technicianId = typeof fields.technicianId === "string" && /^[0-9a-f-]{36}$/i.test(fields.technicianId) ? fields.technicianId : "";
  const technicianName = typeof fields.technicianName === "string" ? fields.technicianName.replace(/[\r\n<>]/g, " ").trim().slice(0, 100) : "";
  const sourceGuide = typeof fields.sourceGuide === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(fields.sourceGuide) && fields.sourceGuide.length <= 96
    ? fields.sourceGuide : "";
  const attribution = normalizeAssistanceAttribution(fields.attribution ?? { sourcePath: fields.sourcePath });
  const sourcePath = attribution.sourcePath ?? "";
  const crmContext = assistanceCrmContext(attribution, fields.categorySlug, fields.serviceSlug, fields.searchModality);
  const dossierText = (value: string) => value.replace(/[\r\n<>]/g, " ").trim().slice(0, 180);
  const urgencyLabels: Record<TriageDossier["urgency"], string> = {
    urgent: "Urgência declarada pelo visitante",
    tomorrow: "Amanhã, conforme relato",
    flexible: "Sem urgência, conforme relato",
    unknown: "A combinar — não informado",
  };
  const statusLine = "Status: contato ainda não liberado; esta solicitação não confirma nenhuma compra.";
  const result = {
    name, ...contact,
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
      ...(fields.triageDossier ? [
        "Dossiê inicial da triagem (orientativo):",
        "Resumo: " + dossierText(fields.triageDossier.summary),
        ...(fields.triageDossier.equipment ? ["Equipamento identificado: " + dossierText(fields.triageDossier.equipment)] : []),
        ...(fields.triageDossier.symptoms.length ? ["Sintomas relatados: " + fields.triageDossier.symptoms.map(dossierText).slice(0, 4).join("; ")] : []),
        "Urgência: " + urgencyLabels[fields.triageDossier.urgency],
        ...(fields.modalityGuidance ? ["Modalidade orientativa: " + dossierText(fields.modalityGuidance)] : []),
        "Próximo passo: " + dossierText(fields.triageDossier.nextStep),
      ] : []),
      statusLine,
      ...(crmContext ? [crmContext] : []),
    ].join("\n"),
  };
  // Optional derived details never make a previously valid record too long:
  // retain the complete original report and legacy dossier if they don't fit.
  if (fields.triageDossier && fields.includeDeclaredTriageDetails) {
    const extra = declaredTriageRows(issue).map(row => row.label + ": " + row.value);
    if (extra.length) {
      const pivot = result.message.lastIndexOf("\n" + statusLine);
      const extended = result.message.slice(0, pivot) + "\n" + extra.join("\n") + result.message.slice(pivot);
      if (Array.from(extended).length <= 3000) result.message = extended;
    }
  }
  // Existing DB constraint: never silently truncate the issue or send a payload too long.
  return Array.from(result.message).length <= 3000 ? result : null;
}

