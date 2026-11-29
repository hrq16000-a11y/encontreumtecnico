import { readClientRecord, type ClientRecord } from "./admin-client-record-client";

export const CLIENT_LINK_PROOFS_ENABLED = import.meta.env["VITE_EUT_CLIENT_LINK_PROOFS_ENABLED"] === "true";
type RpcName = "eut_admin_client_link_proof_find" | "eut_admin_client_link_proof_get" |
  "eut_admin_client_link_proof_issue" | "eut_admin_client_link_proof_revoke" |
  "eut_client_link_proof_accept" | "eut_admin_client_link_finalize" | "eut_admin_client_record_get" | "eut_admin_client_record_command";
export type LinkRpc = (name: RpcName, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>;
export type ProofMethod = "verified_existing_channel" | "verified_in_person";
export type ProofState = "pending" | "accepted" | "revoked" | "expired" | "consumed";
export type ClientLinkProof = {
  id: string; recordId: string; accountId: string; revision: number; method: ProofMethod;
  state: ProofState; expiresAt: string; acceptedAt: string | null; ready: boolean; linked: boolean;
};
const object = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : null;
export const isExactUuid = (v: unknown): v is string =>
  typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v) &&
  v !== "00000000-0000-0000-0000-000000000000";
const revision = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 1;
const timestamp = (v: unknown): v is string => typeof v === "string" && v.length <= 64 && Number.isFinite(Date.parse(v));
const methodOk = (v: unknown): v is ProofMethod => v === "verified_existing_channel" || v === "verified_in_person";
export const isProofSecret = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{64}$/.test(v);

export function parseLinkProof(value: unknown, recordId: string, accountId: string): ClientLinkProof | null {
  const p = object(value);
  if (!p || !isExactUuid(recordId) || !isExactUuid(accountId) || p["record_id"] !== recordId ||
    p["account_id"] !== accountId || !isExactUuid(p["proof_id"]) || !revision(p["record_revision"]) ||
    !methodOk(p["method"]) || !timestamp(p["expires_at"]) ||
    !(p["accepted_at"] === null || timestamp(p["accepted_at"])) ||
    typeof p["state"] !== "string" || !["pending", "accepted", "revoked", "expired", "consumed"].includes(p["state"]) ||
    typeof p["ready_for_review"] !== "boolean" || typeof p["linked"] !== "boolean" ||
    "secret" in p || "token_digest" in p ||
    (p["state"] === "pending" && p["accepted_at"] !== null) ||
    ((p["state"] === "accepted" || p["state"] === "consumed") && p["accepted_at"] === null) ||
    (p["ready_for_review"] && p["state"] !== "accepted") || p["linked"] !== (p["state"] === "consumed")) return null;
  return { id: p["proof_id"], recordId, accountId, revision: p["record_revision"], method: p["method"],
    state: p["state"] as ProofState, expiresAt: p["expires_at"], acceptedAt: p["accepted_at"],
    ready: p["ready_for_review"], linked: p["linked"] };
}
export type ProofLookup = { kind: "found"; proof: ClientLinkProof } | { kind: "missing" } | { kind: "unavailable" };
export async function findClientLinkProof(rpc: LinkRpc, recordId: string, accountId: string): Promise<ProofLookup> {
  if (!isExactUuid(recordId) || !isExactUuid(accountId)) return { kind: "unavailable" };
  try {
    const { data, error } = await rpc("eut_admin_client_link_proof_find", { _record_id: recordId, _account_id: accountId });
    if (error) return { kind: object(error)?.["code"] === "P0002" ? "missing" : "unavailable" };
    const proof = parseLinkProof(data, recordId, accountId);
    return proof ? { kind: "found", proof } : { kind: "unavailable" };
  } catch { return { kind: "unavailable" }; }
}
export function canLinkClientRecord(record: ClientRecord): boolean {
  return isExactUuid(record.recordId) && revision(record.revision) && record.revision < Number.MAX_SAFE_INTEGER &&
    record.authUserId === null && !record.accountExists && record.active && !record.archived &&
    !record.contactRestricted && !record.accountRestricted;
}
export async function issueClientLinkProof(rpc: LinkRpc, record: ClientRecord, accountId: string, method: ProofMethod, attested: boolean):
  Promise<{ kind: "issued"; proof: ClientLinkProof; secret: string } | { kind: "uncertain" | "invalid" }> {
  if (!canLinkClientRecord(record) || !isExactUuid(accountId) || !methodOk(method) || attested !== true) return { kind: "invalid" };
  try {
    const { data, error } = await rpc("eut_admin_client_link_proof_issue", {
      _record_id: record.recordId, _expected_revision: record.revision, _account_id: accountId, _method: method, _attested: true,
    });
    const p = object(data);
    if (error || !p || !isExactUuid(p["proof_id"]) || !isProofSecret(p["secret"]) ||
      !timestamp(p["expires_at"]) || p["state"] !== "pending" || p["linked"] !== false) return { kind: "uncertain" };
    const result = await findClientLinkProof(rpc, record.recordId, accountId);
    if (result.kind !== "found" || result.proof.id !== p["proof_id"] ||
      result.proof.revision !== record.revision || result.proof.method !== method ||
      result.proof.state !== "pending" || result.proof.expiresAt !== p["expires_at"]) return { kind: "uncertain" };
    return { kind: "issued", proof: result.proof, secret: p["secret"] };
  } catch { return { kind: "uncertain" }; }
}
export async function revokeClientLinkProof(rpc: LinkRpc, proof: ClientLinkProof, confirm: boolean): Promise<ProofLookup> {
  if (!isExactUuid(proof.id) || !confirm || !["pending", "accepted"].includes(proof.state)) return { kind: "unavailable" };
  try { await rpc("eut_admin_client_link_proof_revoke", { _proof_id: proof.id, _confirm: true }); } catch { /* Only an exact read can confirm the effect. */ }
  const result = await findClientLinkProof(rpc, proof.recordId, proof.accountId);
  return result.kind === "found" && result.proof.id === proof.id && result.proof.state === "revoked"
    ? result : { kind: "unavailable" };
}
export async function acceptClientLinkProof(rpc: LinkRpc, proofId: string, secret: string, confirm: boolean): Promise<"accepted" | "uncertain" | "invalid"> {
  if (!isExactUuid(proofId) || !isProofSecret(secret) || confirm !== true) return "invalid";
  try {
    const { data, error } = await rpc("eut_client_link_proof_accept", { _proof_id: proofId, _secret: secret, _confirm: true });
    const p = object(data);
    return !error && p?.["accepted"] === true && p["linked"] === false ? "accepted" : "uncertain";
  } catch { return "uncertain"; }
}
export type FinalizeIntent = Readonly<{ requestId: string; proofId: string; recordId: string; expectedRevision: number; accountId: string; receiptKnown?: true }>;
export function prepareLinkFinalize(record: ClientRecord, proof: ClientLinkProof, requestId: string, confirm: boolean): FinalizeIntent | null {
  if (!confirm || !canLinkClientRecord(record) || !isExactUuid(requestId) || !isExactUuid(proof.id) ||
    !isExactUuid(proof.accountId) || proof.recordId !== record.recordId || proof.revision !== record.revision ||
    proof.state !== "accepted" || !proof.ready || proof.linked) return null;
  return { requestId, proofId: proof.id, recordId: record.recordId, expectedRevision: record.revision, accountId: proof.accountId };
}
export async function executeLinkFinalize(rpc: LinkRpc, intent: FinalizeIntent):
  Promise<{ kind: "confirmed"; record: ClientRecord } | { kind: "uncertain"; pending: FinalizeIntent }> {
  let pending = intent;
  try {
    if (!intent.receiptKnown) {
      const { data, error } = await rpc("eut_admin_client_link_finalize", {
        _request_id: intent.requestId, _proof_id: intent.proofId, _record_id: intent.recordId,
        _expected_revision: intent.expectedRevision, _account_id: intent.accountId, _confirm: true,
      });
      const p = object(data);
      if (error || !p || p["record_id"] !== intent.recordId || p["record_key"] !== "client-record:" + intent.recordId ||
        p["account_id"] !== intent.accountId || p["proof_id"] !== intent.proofId ||
        p["revision"] !== intent.expectedRevision + 1 || p["linked"] !== true || typeof p["idempotent"] !== "boolean")
        return { kind: "uncertain", pending };
      pending = { ...intent, receiptKnown: true };
    }
    const record = await readClientRecord(rpc, intent.recordId);
    const found = await findClientLinkProof(rpc, intent.recordId, intent.accountId);
    if (record && record.revision === intent.expectedRevision + 1 && record.authUserId === intent.accountId &&
        record.accountExists && found.kind === "found" && found.proof.id === intent.proofId &&
        found.proof.revision === intent.expectedRevision && found.proof.state === "consumed" && found.proof.linked)
      return { kind: "confirmed", record };
  } catch { /* Never convert uncertainty into success. */ }
  return { kind: "uncertain", pending };
}
