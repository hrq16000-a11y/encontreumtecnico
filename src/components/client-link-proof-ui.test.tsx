// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: vi.fn() } }));
import { AdminClientLinkProof } from "./admin-client-link-proof";
import { ClientLinkProofAccept } from "./client-link-proof-accept";
import type { LinkRpc } from "@/lib/client-link-proof-client";
import type { ClientRecord } from "@/lib/admin-client-record-client";

const id = "11111111-1111-4111-8111-111111111111", account = "22222222-2222-4222-8222-222222222222";
const proof = "33333333-3333-4333-8333-333333333333";
const secret = "a".repeat(64);
const record: ClientRecord = { recordId: id, revision: 1, name: "Cliente sintético", city: null, email: null, phone: null,
  active: true, archived: false, authUserId: null, accountExists: false, contactRestricted: false, accountRestricted: false };
const raw = { record_id: id, account_id: account, proof_id: proof, record_revision: 1, method: "verified_in_person",
  state: "pending", expires_at: "2026-11-29T12:20:00+00:00", accepted_at: null, linked: false, ready_for_review: false };
const ok = (data: unknown) => ({ data, error: null });
const missing = { data: null, error: { code: "P0002" } };
afterEach(cleanup);
async function startIssue(rpc: ReturnType<typeof vi.fn<LinkRpc>>) {
  render(<AdminClientLinkProof record={record} rpc={rpc} onLinked={vi.fn()} onExit={vi.fn()} />);
  fireEvent.change(screen.getByLabelText("UUID exato da conta"), { target: { value: account } });
  fireEvent.click(screen.getByRole("button", { name: "Consultar prova" }));
  await screen.findByText(/Prova não localizada nesta consulta/);
  fireEvent.change(screen.getByLabelText("Como verificou o titular?"), { target: { value: "verified_in_person" } });
  const emit = screen.getByRole("button", { name: "Emitir prova temporária" });
  expect((emit as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByLabelText(/Verifiquei de forma independente/));
  fireEvent.click(emit);
}
describe("A1.7 proof interfaces", () => {
  it("displays a confirmed code masked, clears it on query, never sends automatic communication", async () => {
    const rpc = vi.fn<LinkRpc>().mockResolvedValueOnce(missing).mockResolvedValueOnce(ok({ proof_id: proof, secret, state: "pending", linked: false, expires_at: raw.expires_at }))
      .mockResolvedValueOnce(ok(raw)).mockResolvedValueOnce(ok(raw));
    await startIssue(rpc);
    const code = await screen.findByLabelText("Código de uso único") as HTMLInputElement;
    expect(code.type).toBe("password");
    expect(code.value).toBe(secret);
    fireEvent.click(screen.getByRole("button", { name: "Consultar prova" }));
    await waitFor(() => expect(screen.queryByLabelText("Código de uso único")).toBeNull());
    expect(rpc.mock.calls.map(([name]) => name)).toEqual(["eut_admin_client_link_proof_find",
      "eut_admin_client_link_proof_issue", "eut_admin_client_link_proof_find", "eut_admin_client_link_proof_find"]);
  });
  it("blocks re-emission after a lost response even when exact lookup is empty", async () => {
    const rpc = vi.fn<LinkRpc>().mockResolvedValueOnce(missing).mockRejectedValueOnce(new Error("timeout")).mockResolvedValueOnce(missing);
    await startIssue(rpc);
    await screen.findByText(/Resultado incerto/);
    fireEvent.click(screen.getByRole("button", { name: "Consultar prova" }));
    await screen.findByText(/Prova não localizada nesta consulta/);
    expect(screen.queryByRole("button", { name: "Emitir prova temporária" })).toBeNull();
    expect(rpc).toHaveBeenCalledTimes(3);
  });
  it("client requires consent, clears code at submission and says only acceptance", async () => {
    const rpc = vi.fn<LinkRpc>().mockResolvedValueOnce(ok({ accepted: true, linked: false }));
    render(<ClientLinkProofAccept rpc={rpc} />);
    fireEvent.click(screen.getByRole("button", { name: /Recebi um código/ }));
    fireEvent.change(screen.getByLabelText("Referência da prova"), { target: { value: proof } });
    const code = screen.getByLabelText("Código de uso único") as HTMLInputElement;
    fireEvent.change(code, { target: { value: secret } });
    const submit = screen.getByRole("button", { name: "Confirmar titularidade" }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText(/Confirmo que solicitei/));
    fireEvent.click(submit);
    await screen.findByText(/O vínculo ainda depende da revisão do administrador/);
    expect(screen.queryByLabelText("Código de uso único")).toBeNull();
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("eut_client_link_proof_accept", { _proof_id: proof, _secret: secret, _confirm: true });
  });
});
