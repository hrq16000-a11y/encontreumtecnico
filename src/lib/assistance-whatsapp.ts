import { assistanceWhatsAppDetails } from "./assistance-attribution";
/** Prepared client-initiated WhatsApp handoff AFTER durable database insert.
 * This does not send a message, confirm delivery or unlock any private number.
 * Keep the destination out of public profiles, CTAs and SEO markup.
 */
import { isValidAssistanceEmail, savedAssistanceWhatsApp } from "./assistance-intent";

const BUSINESS_WHATSAPP = "5541997452053";
export type SavedAssistanceLead = { name: string; email: string | null; whatsapp_e164?: string | null; subject: string; message: string; id?: string };

export function buildSavedLeadWhatsAppUrl(lead: SavedAssistanceLead): string {
  const name = lead.name.trim().slice(0, 100).replace(/[\r\n<>]/g, " ");
  const email = (lead.email ?? "").trim().slice(0, 255).replace(/[\r\n<>]/g, " ");
  const subject = lead.subject.trim().slice(0, 160).replace(/[\r\n<>]/g, " ");
  const details = assistanceWhatsAppDetails(lead.message).trim().slice(0, 2500).replace(/[<>]/g, "");
  const phone = savedAssistanceWhatsApp(lead.message, lead.whatsapp_e164);
  if (!name || (!isValidAssistanceEmail(email) && !phone) || !subject || !details) throw new Error("Invalid saved lead");
  const msg = [
    "Olá, equipe Encontre um Técnico!",
    "Já registrei este pedido no funil do portal e gostaria de continuar o atendimento.",
    "",
    ...(lead.id && /^[0-9a-f-]{36}$/i.test(lead.id) ? ["Protocolo: " + lead.id] : []),
    "Cliente: " + name,
    ...(email && isValidAssistanceEmail(email) ? ["E-mail para retorno: " + email] : []),
    ...(phone && !details.includes("WhatsApp para retorno: " + phone) ? ["WhatsApp para retorno: " + phone] : []),
    "Assunto: " + subject,
    "",
    details,
    "",
    "O envio desta conversa não concede acesso ao telefone privado de nenhum técnico nem confirma pagamento.",
  ].join("\n");
  return "https://api.whatsapp.com/send?phone=" + BUSINESS_WHATSAPP + "&text=" + encodeURIComponent(msg);
}


/** Same-tab handoff avoids relying on popup permission after an asynchronous INSERT.
 * The caller must establish explicit intent and acknowledged persistence first.
 * Navigation is only an attempt, never evidence of a delivered message.
 */
export function openSavedLeadWhatsApp(lead: SavedAssistanceLead): void {
  window.location.assign(buildSavedLeadWhatsAppUrl(lead));
}
