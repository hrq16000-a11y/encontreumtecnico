import { describe, expect, it, vi } from "vitest";
import { parseClientRecord } from "./admin-client-record-client";
import { acceptClientLinkProof, executeLinkFinalize, findClientLinkProof, issueClientLinkProof,
  parseLinkProof, prepareLinkFinalize, revokeClientLinkProof } from "./client-link-proof-client";

const recordId = "11111111-1111-4111-8111-111111111111";
const account = "22222222-2222-4222-8222-222222222222";
const proofId = "33333333-3333-4333-8333-333333333333";
const requestId = "44444444-4444-4444-8444-444444444444";
const rawRecord = { record_id: recordId, record_key: "client-record:" + recordId, revision: 3, role: "cliente", origin: "manual",
  name: "Cliente sintético", city_ibge_id: null, city: null, uf: null, email: null, phone: null, auth_user_id: null,
  admin_active: true, archived: false, contact_restricted: false, account_exists: false, account_restricted: false };
const record = parseClientRecord(rawRecord, recordId)!;
const expires = "2026-11-29T12:20:00+00:00";
const secret = "a".repeat(64);
const rawProof = { proof_id: proofId, record_id: recordId, account_id: account, record_revision: 3,
  method: "verified_in_person", state: "pending", expires_at: expires, accepted_at: null,
  ready_for_review: false, linked: false };
const issued = { proof_id: proofId, secret, state: "pending", expires_at: expires, linked: false };
const acceptedRaw = { ...rawProof, state: "accepted", accepted_at: "2026-11-29T12:01:00+00:00", ready_for_review: true };
const accepted = parseLinkProof(acceptedRaw, recordId, account)!;
const consumed = { ...acceptedRaw, state: "consumed", linked: true, ready_for_review: false };
const receipt = { record_id: recordId, record_key: "client-record:" + recordId, account_id: account, proof_id: proofId, revision: 4, linked: true, idempotent: false };
const linked = { ...rawRecord, revision: 4, auth_user_id: account, account_exists: true };
const ok = (data: unknown) => ({ data, error: null });
const failed = (code: string) => ({ data: null, error: { code } });

describe("A1.7 exact client link proof adapter", () => {
  it("rejects divergent pairs, falsified readiness, leaked secrets and malformed states", () => {
    expect(parseLinkProof(rawProof, recordId, account)?.state).toBe("pending");
    for (const invalid of [{ ...rawProof, account_id: recordId }, { ...rawProof, ready_for_review: true },
      { ...rawProof, secret }, { ...rawProof, state: ["pending"] }, { ...rawProof, linked: true }])
      expect(parseLinkProof(invalid, recordId, account)).toBeNull();
  });
  it("only looks up the exact pair without retrieving secret, distinguishes not found", async () => {
    const rpc = vi.fn().mockResolvedValueOnce(failed("P0002")).mockResolvedValueOnce(ok(rawProof));
    expect(await findClientLinkProof(rpc, recordId, account)).toEqual({ kind: "missing" });
    expect(await findClientLinkProof(rpc, recordId, account)).toMatchObject({ kind: "found", proof: { id: proofId, accountId: account } });
    expect(rpc).toHaveBeenNthCalledWith(1, "eut_admin_client_link_proof_find", { _record_id: recordId, _account_id: account });
  });
  it("requires independent attestation and shows the one-time secret only after exact readback", async () => {
    const rpc = vi.fn().mockResolvedValueOnce(ok(issued)).mockResolvedValueOnce(ok(rawProof));
    expect(await issueClientLinkProof(rpc, record, account, "verified_in_person", false)).toEqual({ kind: "invalid" });
    expect(rpc).not.toHaveBeenCalled();
    expect(await issueClientLinkProof(rpc, record, account, "verified_in_person", true)).toMatchObject({ kind: "issued", secret, proof: { id: proofId } });
    expect(rpc).toHaveBeenNthCalledWith(1, "eut_admin_client_link_proof_issue", { _record_id: recordId, _account_id: account, _expected_revision: 3, _method: "verified_in_person", _attested: true });
  });
  it("lost issue or mismatched read never returns code or retries emission", async () => {
    const rpc = vi.fn().mockResolvedValueOnce(ok(issued)).mockResolvedValueOnce(ok({ ...rawProof, record_revision: 2 }));
    expect(await issueClientLinkProof(rpc, record, account, "verified_in_person", true)).toEqual({ kind: "uncertain" });
    expect(rpc).toHaveBeenCalledTimes(2);
    const lost = vi.fn().mockRejectedValue(new Error("transport"));
    expect(await issueClientLinkProof(lost, record, account, "verified_in_person", true)).toEqual({ kind: "uncertain" });
    expect(lost).toHaveBeenCalledTimes(1);
  });
  it("revokes only with confirmation and matching readback", async () => {
    const proof = parseLinkProof(rawProof, recordId, account)!;
    const rpc = vi.fn().mockResolvedValueOnce(failed("50000")).mockResolvedValueOnce(ok({ ...rawProof, state: "revoked" }));
    expect(await revokeClientLinkProof(rpc, proof, false)).toEqual({ kind: "unavailable" });
    expect(rpc).not.toHaveBeenCalled();
    expect(await revokeClientLinkProof(rpc, proof, true)).toMatchObject({ kind: "found", proof: { state: "revoked" } });
  });
  it("accepts only explicit titular consent, never describes accepted as linked", async () => {
    const rpc = vi.fn().mockResolvedValueOnce(ok({ accepted: true, linked: true })).mockResolvedValueOnce(ok({ accepted: true, linked: false }));
    expect(await acceptClientLinkProof(rpc, proofId, secret, false)).toBe("invalid");
    expect(rpc).not.toHaveBeenCalled();
    expect(await acceptClientLinkProof(rpc, proofId, secret, true)).toBe("uncertain");
    expect(await acceptClientLinkProof(rpc, proofId, secret, true)).toBe("accepted");
  });
  it("prepares only a ready accepted proof of the exact revision and explicit confirmation", () => {
    expect(prepareLinkFinalize(record, accepted, requestId, false)).toBeNull();
    expect(prepareLinkFinalize(record, { ...accepted, revision: 2 }, requestId, true)).toBeNull();
    expect(prepareLinkFinalize(record, { ...accepted, ready: false }, requestId, true)).toBeNull();
    expect(prepareLinkFinalize(record, accepted, requestId, true)).toEqual({ requestId, proofId, recordId, expectedRevision: 3, accountId: account });
  });
  it("recovers uncertain write with identical request and reads exact record and consumed proof", async () => {
    const intent = prepareLinkFinalize(record, accepted, requestId, true)!;
    const rpc = vi.fn().mockRejectedValueOnce(new Error("timeout")).mockResolvedValueOnce(ok({ ...receipt, idempotent: true }))
      .mockResolvedValueOnce(ok(linked)).mockResolvedValueOnce(ok(consumed));
    const first = await executeLinkFinalize(rpc, intent);
    expect(first).toEqual({ kind: "uncertain", pending: intent });
    if (first.kind !== "uncertain") throw new Error("expected uncertainty");
    expect(await executeLinkFinalize(rpc, first.pending)).toMatchObject({ kind: "confirmed", record: { revision: 4, authUserId: account } });
    expect(rpc.mock.calls[0]).toEqual(rpc.mock.calls[1]);
  });
  it("known receipt with divergent readback retries reads only, never sends another write", async () => {
    const intent = prepareLinkFinalize(record, accepted, requestId, true)!;
    const rpc = vi.fn().mockResolvedValueOnce(ok(receipt)).mockResolvedValueOnce(ok(rawRecord)).mockResolvedValueOnce(ok(consumed))
      .mockResolvedValueOnce(ok(linked)).mockResolvedValueOnce(ok(consumed));
    const first = await executeLinkFinalize(rpc, intent);
    expect(first).toEqual({ kind: "uncertain", pending: { ...intent, receiptKnown: true } });
    if (first.kind !== "uncertain") throw new Error("expected uncertainty");
    expect(await executeLinkFinalize(rpc, first.pending)).toMatchObject({ kind: "confirmed" });
    expect(rpc.mock.calls.map(([name]) => name)).toEqual(["eut_admin_client_link_finalize",
      "eut_admin_client_record_get", "eut_admin_client_link_proof_find", "eut_admin_client_record_get", "eut_admin_client_link_proof_find"]);
  });
});
