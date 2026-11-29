// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const mock = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mock.rpc } }));
vi.mock("@/hooks/use-municipalities", () => ({ useMunicipalities: (uf: string) => ({
  cities: uf === "PR" ? [{ id: 4106902, uf: "PR", name: "Curitiba" }] : [],
  loading: false, error: false, retry: vi.fn(),
}) }));
import { AdminClientRecordDialog } from "./admin-client-record-dialog";

const id = "11111111-1111-4111-8111-111111111111";
const key = "client-record:" + id;
const receipt = { record_id: id, record_key: key, revision: 1, admin_active: true, archived: false, created: true, idempotent: false };
const record = { record_id: id, record_key: key, revision: 1, role: "cliente", origin: "manual",
  name: "Cliente sintético", city_ibge_id: null, city: null, uf: null, email: null, phone: null,
  admin_active: true, archived: false, contact_restricted: false, auth_user_id: null };
const ok = (data: unknown) => ({ data, error: null });
const error = (code: string) => ({ data: null, error: { code } });
beforeEach(() => {
  mock.rpc.mockReset();
  vi.stubGlobal("crypto", { randomUUID: () => "33333333-3333-4333-8333-333333333333" });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function fillNewClient() {
  await screen.findByRole("button", { name: "Cadastrar cliente" });
  fireEvent.change(screen.getByLabelText("Nome do cliente"), { target: { value: record.name } });
  fireEvent.change(screen.getByLabelText("Justificativa administrativa"), { target: { value: "Cadastro solicitado" } });
}
describe("A1.4 diálogo administrativo de ficha manual", () => {
  it("desabilitado não consulta nem oferece gravação", () => {
    render(<AdminClientRecordDialog recordId={null} enabled={false} onClose={vi.fn()} onRefresh={vi.fn()} />);
    expect(screen.getByText("Editor ainda não habilitado neste ambiente.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Cadastrar cliente" })).toBeNull();
    expect(mock.rpc).not.toHaveBeenCalled();
  });
  it("recusa abertura sem autorização", async () => {
    mock.rpc.mockResolvedValueOnce(error("42501"));
    render(<AdminClientRecordDialog recordId={null} enabled onClose={vi.fn()} onRefresh={vi.fn()} />);
    await screen.findByText(/Nenhum comando foi enviado/);
    expect(screen.queryByRole("button", { name: "Cadastrar cliente" })).toBeNull();
    expect(mock.rpc).toHaveBeenCalledTimes(1);
  });
  it("cadastra e passa a editar a mesma ficha somente após releitura", async () => {
    mock.rpc.mockResolvedValueOnce(error("P0002")).mockResolvedValueOnce(ok(receipt)).mockResolvedValueOnce(ok(record));
    const refresh = vi.fn();
    render(<AdminClientRecordDialog recordId={null} enabled onClose={vi.fn()} onRefresh={refresh} />);
    await fillNewClient();
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar cliente" }));
    await screen.findByText("Operação salva e confirmada pela releitura da ficha.");
    expect(screen.getByRole("button", { name: "Salvar edição" })).toBeTruthy();
    expect(screen.getByText(/UUID: 11111111/)).toBeTruthy();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(mock.rpc.mock.calls.map(([name]) => name)).toEqual([
      "eut_admin_client_record_get", "eut_admin_client_record_command", "eut_admin_client_record_get",
    ]);
  });
  it("recupera leitura incerta sem reenviar a mutação", async () => {
    mock.rpc.mockResolvedValueOnce(error("P0002")).mockResolvedValueOnce(ok(receipt))
      .mockResolvedValueOnce(error("42501")).mockResolvedValueOnce(ok(record));
    const refresh = vi.fn(), close = vi.fn();
    render(<AdminClientRecordDialog recordId={null} enabled onClose={close} onRefresh={refresh} />);
    await fillNewClient();
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar cliente" }));
    await screen.findByText("Resultado não confirmado.");
    expect(refresh).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Cadastrar cliente" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(close).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Reconsultar ficha" }));
    await screen.findByText("Operação salva e confirmada pela releitura da ficha.");
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(mock.rpc.mock.calls.filter(([name]) => name === "eut_admin_client_record_command")).toHaveLength(1);
  });
  it("confirma cidade por ID canônico com teclado, não pelo texto pesquisado", async () => {
    mock.rpc.mockResolvedValueOnce(error("P0002")).mockResolvedValueOnce(ok(receipt))
      .mockResolvedValueOnce(ok({ ...record, city_ibge_id: 4106902, city: "Curitiba", uf: "PR" }));
    render(<AdminClientRecordDialog recordId={null} enabled onClose={vi.fn()} onRefresh={vi.fn()} />);
    await fillNewClient();
    const uf = screen.getByRole("combobox", { name: "UF para pesquisar município" });
    fireEvent.change(uf, { target: { value: "Parana" } }); fireEvent.keyDown(uf, { key: "Enter" });
    const city = await screen.findByRole("combobox", { name: "Pesquisar município IBGE" });
    fireEvent.change(city, { target: { value: "curitiba" } }); fireEvent.keyDown(city, { key: "Enter" });
    expect(screen.getByText(/Curitiba\/PR · IBGE 4106902/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar cliente" }));
    await screen.findByText("Operação salva e confirmada pela releitura da ficha.");
    expect(mock.rpc.mock.calls[1]?.[1]?._fields.cityId).toBe(4106902);
  });
});
