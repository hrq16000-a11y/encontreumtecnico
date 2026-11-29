import { normalizeBrazilPhoneE164, type AdminCity } from "./admin-technician-crud-intent.ts";

/**
 * Offline preparation only. No permission, persistence, role change, identity
 * claim or implicit contact consent. The server must independently validate
 * identity, revision, actor, deduplication, command idempotency and audit.
 */
type ContactChange = { kind: "keep" | "remove" } | { kind: "replace"; value: string };
type ClientFields = {
  name: string;
  cityId: number | null;
  email: ContactChange;
  phone: ContactChange;
};
type ClientCommand = {
  requestId: string;
  reason: string;
};
type ExistingClientCommand = ClientCommand & {
  recordId: string;
  expectedRevision: number;
};
export type ClientDraft =
  | (ClientCommand & { action: "create"; fields: ClientFields })
  | (ExistingClientCommand & { action: "update"; fields: ClientFields })
  | (ExistingClientCommand & { action: "suspend" | "reactivate" | "archive" | "restore" });

export type ClientState = {
  recordId: string;
  revision: number;
  active: boolean;
  archived: boolean;
  contactRestricted: boolean;
  accountRestricted: boolean;
};
type PreparedClient = {
  kind: "preview_only";
  requestId: string;
  action: ClientDraft["action"];
  role: "cliente";
  recordId: string | null;
  expectedRevision: number | null;
  reason: string;
  /** Private intent for an eventual authorized RPC; never log or serialize publicly. */
  fields: ClientFields | null;
  auditPreview: {
    changesPhone: boolean;
    changesEmail: boolean;
    preservesRestrictions: true;
    createsAccount: false;
    grantsConsent: false;
  };
};
type Result = { ok: true; value: PreparedClient } | { ok: false; issues: string[] };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NIL_UUID = "00000000-0000-0000-0000-000000000000";
const PRIVATE_TEXT = /(?:@|https?:\/\/|www\.|wa\.me|(?:\+?\d[\d\s().-]{8,}\d))/i;
const CONTROL = /[\u0000-\u001f\u007f]/;
const EMAIL = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;
const validId = (id: string) => UUID.test(id) && id !== NIL_UUID;
const validRevision = (revision: number) => Number.isSafeInteger(revision) && revision > 0;

export function prepareAdminClientIntent(
  draft: ClientDraft,
  cities: readonly AdminCity[],
  current: ClientState | null,
): Result {
  const issues: string[] = [];
  const reason = draft.reason.trim();
  if (!validId(draft.requestId)) issues.push("Chave da operação inválida.");
  if (reason.length < 8 || reason.length > 400 || PRIVATE_TEXT.test(reason) || CONTROL.test(reason))
    issues.push("Justificativa inválida; não inclua contatos ou links.");

  if (draft.action === "create") {
    if (current !== null) issues.push("Cadastro novo não modifica ficha existente.");
  } else {
    if (!validId(draft.recordId) || !validRevision(draft.expectedRevision) ||
        !current || current.recordId !== draft.recordId || current.revision !== draft.expectedRevision)
      issues.push("Identidade ou revisão divergente. Recarregue a ficha.");
    if (current) {
      if (current.archived && draft.action !== "restore")
        issues.push("Ficha arquivada: restaure antes de editar ou mudar situação.");
      if (!current.archived && draft.action === "restore")
        issues.push("Ficha não está arquivada.");
      if (draft.action === "suspend" && !current.active)
        issues.push("Ficha já suspensa.");
      if (draft.action === "reactivate" && current.active)
        issues.push("Ficha já habilitada.");
      if (draft.action === "reactivate" && (current.accountRestricted || current.contactRestricted))
        issues.push("Restrição vinculada exige revisão; não reative por este fluxo.");
    }
  }

  let fields: ClientFields | null = null;
  if (draft.action === "create" || draft.action === "update") {
    const { name: rawName, cityId, email: inputEmail, phone: inputPhone } = draft.fields;
    const name = rawName.trim();
    if (name.length < 3 || name.length > 120 || PRIVATE_TEXT.test(name) || CONTROL.test(name))
      issues.push("Nome cadastral inválido; não inclua contatos ou links.");
    if (cityId !== null && (!Number.isInteger(cityId) || !cities.some((c) =>
      c.id === cityId && /^[A-Z]{2}$/.test(c.uf) && c.name.trim().length > 0)))
      issues.push("Município não consta no catálogo IBGE.");
    if (draft.action === "create" && (inputPhone.kind === "remove" || inputEmail.kind === "remove"))
      issues.push("Cadastro novo não possui contatos para remover.");

    let email = inputEmail;
    if (inputEmail.kind === "replace") {
      const value = inputEmail.value.trim().toLowerCase();
      if (value.length > 254 || CONTROL.test(value) || !EMAIL.test(value))
        issues.push("E-mail inválido.");
      email = { kind: "replace", value };
    }
    let phone = inputPhone;
    if (inputPhone.kind === "replace") {
      const value = /^\+?[\d ()-]+$/.test(inputPhone.value)
        ? normalizeBrazilPhoneE164(inputPhone.value) : null;
      if (!value) issues.push("Telefone inválido.");
      else phone = { kind: "replace", value };
    }
    if (current?.contactRestricted && (inputPhone.kind !== "keep" || inputEmail.kind !== "keep"))
      issues.push("Contato restrito não pode ser substituído ou removido por este fluxo.");
    fields = { name, cityId, email: { ...email }, phone: { ...phone } };
  }
  if (issues.length > 0) return { ok: false, issues };
  return {
    ok: true,
    value: {
      kind: "preview_only",
      action: draft.action,
      requestId: draft.requestId,
      role: "cliente",
      recordId: draft.action === "create" ? null : draft.recordId,
      expectedRevision: draft.action === "create" ? null : draft.expectedRevision,
      reason,
      fields,
      auditPreview: {
        changesPhone: fields !== null && fields.phone.kind !== "keep",
        changesEmail: fields !== null && fields.email.kind !== "keep",
        preservesRestrictions: true,
        createsAccount: false,
        grantsConsent: false,
      },
    },
  };
}
