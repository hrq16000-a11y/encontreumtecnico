// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import { AdminMemberInvites } from "./admin-member-invites";

const clientId = "11111111-1111-4111-8111-111111111111";
const otherId = "22222222-2222-4222-8222-222222222222";
function row(id: string, target_role: "tecnico" | "cliente", masked_email: string) {
  return { id, target_role, masked_email, status: "pending", created_at: "2026-11-29T00:00:00Z", expires_at: "2026-12-02T00:00:00Z" };
}
const client = row(clientId, "cliente", "cl***@example.test");
const other = row(otherId, "tecnico", "te***@example.test");
beforeEach(() => {
  rpc.mockReset();
  vi.spyOn(window, "confirm").mockReturnValue(true);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

async function fillInvite() {
  const submit = screen.getByRole("button", { name: "Criar convite auditado" });
  await waitFor(() => expect(submit).toBeEnabled());
  fireEvent.change(screen.getByLabelText("E-mail do destinatário"), { target: { value: "CLIENTE@example.test" } });
  fireEvent.change(screen.getByLabelText("Motivo administrativo (auditado)"), { target: { value: "Convite de cadastro sintético" } });
  fireEvent.click(submit);
}

describe("Convite de cliente na central de usuários", () => {
  it("trava o papel, filtra outros convites e só confirma mensagem após releitura por ID", async () => {
    let created = false;
    rpc.mockImplementation((name: string) => Promise.resolve(name === "eut_admin_member_invite_action"
      ? (created = true, { data: { ok: true, action: "create", invite_id: clientId, target_role: "cliente" }, error: null })
      : { data: { invites: created ? [other, client] : [other] }, error: null }));
    render(<AdminMemberInvites initialRole="cliente" lockRole />);
    expect(screen.getByRole("combobox", { name: "Tipo de conta" })).toBeDisabled();
    await fillInvite();
    expect((await screen.findByLabelText("Mensagem de convite para copiar") as HTMLTextAreaElement).value).toContain("cliente@example.test");
    expect(await screen.findByText("cl***@example.test")).toBeInTheDocument();
    expect(screen.queryByText("te***@example.test")).not.toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith("eut_admin_member_invite_action", expect.objectContaining({ _action: "create", _role: "cliente", _email: "cliente@example.test" }));
    const operations = rpc.mock.calls.map(([name]) => name);
    expect(operations.indexOf("eut_admin_member_invites_snapshot", operations.indexOf("eut_admin_member_invite_action") + 1)).toBeGreaterThan(operations.indexOf("eut_admin_member_invite_action"));
    expect(rpc.mock.calls.filter(([name]) => name === "eut_admin_member_invite_action")).toHaveLength(1);
  });

  it("não declara sucesso nem disponibiliza mensagem se a releitura mostra outro identificador", async () => {
    rpc.mockImplementation((name: string) => Promise.resolve(name === "eut_admin_member_invite_action"
      ? { data: { ok: true, action: "create", invite_id: clientId, target_role: "cliente" }, error: null }
      : { data: { invites: [row(otherId, "cliente", "ou***@example.test")] }, error: null }));
    render(<AdminMemberInvites initialRole="cliente" lockRole />);
    await fillInvite();
    expect(await screen.findByRole("alert")).toHaveTextContent("releitura não confirmou");
    expect(screen.queryByLabelText("Mensagem de convite para copiar")).not.toBeInTheDocument();
    expect(rpc.mock.calls.filter(([name]) => name === "eut_admin_member_invite_action")).toHaveLength(1);
  });

  it("não permite registrar convite quando a consulta administrativa falha", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "42501" } });
    render(<AdminMemberInvites initialRole="cliente" lockRole />);
    await screen.findByRole("alert");
    expect(screen.getByRole("button", { name: "Criar convite auditado" })).toBeDisabled();
    expect(rpc.mock.calls.some(([name]) => name === "eut_admin_member_invite_action")).toBe(false);
  });
});
