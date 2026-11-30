// @vitest-environment jsdom
import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { rangeMock, orderMock, profilesMock, rpcMock, clientFlag } = vi.hoisted(() => ({
  rangeMock: vi.fn(),
  orderMock: vi.fn(),
  profilesMock: vi.fn(),
  rpcMock: vi.fn(),
  clientFlag: { enabled: false },
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, params }: { children: ReactNode; params?: { secao?: string } }) => (
    <a href={"/admin/" + (params?.secao ?? "usuarios")}>{children}</a>
  ),
}));
vi.mock("@/components/admin-client-record-dialog", () => ({
  get ADMIN_CLIENT_RECORDS_ENABLED() { return clientFlag.enabled; },
  AdminClientRecordDialog: ({ recordId, onClose, onRefresh }: { recordId: string | null; onClose: () => void; onRefresh: () => void }) =>
    <div data-testid="client-record-stub">{recordId ?? "novo"}
      <button onClick={() => { onRefresh(); onClose(); }}>Confirmar ficha sintética de cliente</button>
      <button onClick={onClose}>Fechar ficha sintética de cliente</button>
    </div>,
}));
vi.mock("@/components/admin-accounts-manager", () => ({
  AdminAccountsManager: ({ exactAccountId }: { exactAccountId?: string }) => <div data-testid="account-manager-stub">{exactAccountId}</div>,
}));
vi.mock("@/components/admin-technician-manager", () => ({
  AdminTechnicianManager: ({ selectedTechnicianId }: { selectedTechnicianId?: string }) =>
    <div data-testid="portal-editor-stub">{selectedTechnicianId}</div>,
}));
vi.mock("@/components/legacy-review-queue", () => ({
  LegacyReviewQueue: ({ exactRecord }: { exactRecord: { kind: string; id: number } }) =>
    <div data-testid="legacy-editor-stub">{exactRecord.kind}:{exactRecord.id}</div>,
}));
vi.mock("@/components/admin-technician-record-editor", () => ({
  AdminTechnicianRecordEditor: ({ existing, sourceId, available, onSaved, onCancel }: {
    existing?: { technician_id: string }; sourceId: string; available: boolean;
    onSaved: (message: string) => void; onCancel: () => void;
  }) => <div data-testid={existing ? "editor-exato" : "novo-tecnico-stub"}>
    <span>{existing?.technician_id ?? sourceId}</span>
    <button disabled={!available} onClick={() => onSaved("Ficha salva e conferida")}>Salvar ficha sintética</button>
    <button onClick={onCancel}>Cancelar ficha sintética</button>
  </div>,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from(table: string) {
      if (table === "user_roles") {
        const query = { order: orderMock, range: rangeMock };
        orderMock.mockReturnValue(query);
        return { select: () => ({ eq: () => query }) };
      }
      if (table === "profiles") {
        return { select: () => ({ in: profilesMock }) };
      }
      throw new Error("Unexpected synthetic Supabase table: " + table);
    },
    rpc: rpcMock,
  },
}));

import { AdminUsersHub } from "./admin-users-hub";

type Role = { user_id: string; created_at: string };
type RoleResult = { data: Role[] | null; count: number | null; error: { message: string } | null };
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

const roles: Role[] = [
  { user_id: "11111111-1111-4111-8111-111111111111", created_at: "2026-11-01" },
  { user_id: "22222222-2222-4222-8222-222222222222", created_at: "2026-11-02" },
];

beforeEach(() => {
  rangeMock.mockReset();
  orderMock.mockReset();
  profilesMock.mockReset();
  rpcMock.mockReset();
  clientFlag.enabled = false;
  window.localStorage.removeItem("eut-admin-users-view-v1");
  window.localStorage.removeItem("eut-admin-users-columns-v1");
  window.history.replaceState(null, "", "/admin/usuarios");
});
afterEach(cleanup);

describe("Painel 360° — recuperação funcional de Administradores", () => {
  it("tenta novamente sem trocar de aba, bloqueia durante loading e mantém a consulta unificada", async () => {
    const pendingRetry = deferred<RoleResult>();
    rangeMock
      .mockResolvedValueOnce({ data: null, count: null, error: { message: "falha sintética" } })
      .mockReturnValueOnce(pendingRetry.promise);
    profilesMock.mockResolvedValue({
      data: [
        { id: roles[0]!.user_id, full_name: "Administradora Sintética A", phone: "SENTINELA_PRIVADA" },
        { id: roles[1]!.user_id, full_name: "Administrador Sintético B", phone: "SENTINELA_PRIVADA" },
      ],
      error: null,
    });
    rpcMock.mockResolvedValue({
      data: { total: 0, items: [], has_more: false, next_cursor: null },
      error: null,
    });

    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    fireEvent.click(screen.getByRole("tab", { name: "Admins" }));

    const retry = await screen.findByRole("button", { name: "Tentar novamente" });
    expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível consultar");
    expect(retry).toBeEnabled();
    fireEvent.click(retry);

    await waitFor(() => expect(rangeMock).toHaveBeenCalledTimes(2));
    expect(screen.getByRole("button", { name: "Atualizar lista" })).toBeDisabled();
    expect(screen.getByRole("tab", { name: "Admins" })).toHaveAttribute("aria-selected", "true");

    await act(async () => {
      pendingRetry.resolve({ data: roles, count: 2, error: null });
    });
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Consultar conta" })).toHaveLength(2));
    expect(screen.getByText("Administradora Sintética A")).toBeInTheDocument();
    expect(screen.getByText("Administrador Sintético B")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Atualizar lista" })).toBeEnabled();
    expect(screen.queryByText("SENTINELA_PRIVADA")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Clientes" }));
    await waitFor(() => expect(rpcMock).toHaveBeenCalledWith(
      "eut_admin_users_unified_360",
      expect.objectContaining({ _role: "cliente", _limit: 30 }),
    ));
    expect(screen.getByRole("tab", { name: "Clientes" })).toHaveAttribute("aria-selected", "true");
  });
});

describe("Painel 360° — edição direta de registros administrativos", () => {
  const a = "33333333-3333-4333-8333-333333333333";
  const b = "44444444-4444-4444-8444-444444444444";
  const c = "55555555-5555-4555-8555-555555555555";
  const sameName = "Técnico Sintético Homônimo";
  const row = (id: string, extra = {}) => ({
    user_key: "registry:" + id, record_key: "registry:" + id,
    auth_user_id: null, name: sameName, roles: ["tecnico"], status: "ATIVO",
    linked_imports: [], ...extra,
  });
  const result = (items: unknown[]) => ({
    data: { total: items.length, items, has_more: false, next_cursor: null }, error: null,
  });
  const exactRow = (id: string) => ({
    technician_id: id, display_name: sameName, origin: "manual",
    source_id: "sintetico:" + id, updated_at: "2026-11-28T01:00:00Z", total_count: 2,
  });

  it("abre a ficha manual sem Auth nem vínculo importado, confirma UUID e atualiza a mesma consulta após salvar", async () => {
    const items = [
      row(a), row(b, { linked_imports: [{ record_key: "imported:" + c }] }),
      row(c, { record_key: "imported:" + c, user_key: "imported:" + c }),
    ];
    rpcMock.mockImplementation((name: string) => {
      if (name === "eut_admin_users_unified_360") return Promise.resolve(result(items));
      if (name === "eut_admin_technician_registry_list") return Promise.resolve({
        data: [exactRow(b), exactRow(a)], error: null,
      });
      throw new Error("RPC inesperada: " + name);
    });
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    const buttons = await screen.findAllByRole("button", { name: "Editar ficha" });
    expect(buttons).toHaveLength(2);
    fireEvent.click(buttons[0]!);
    const editor = await screen.findByTestId("editor-exato");
    expect(editor).toHaveTextContent(a);
    expect(editor).not.toHaveTextContent(b);
    fireEvent.click(within(editor).getByRole("button", { name: "Salvar ficha sintética" }));
    expect(await screen.findByText("Ficha salva e conferida")).toBeInTheDocument();
    await waitFor(() => expect(rpcMock.mock.calls.filter(([name]) =>
      name === "eut_admin_users_unified_360")).toHaveLength(2));
    expect(screen.queryByTestId("editor-exato")).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Todos" })).toHaveAttribute("aria-selected", "true");
  });

  it("não oferece edição direta de importado órfão, identidade divergente, cliente ou chave inválida", async () => {
    rpcMock.mockResolvedValue(result([
      row(a, { record_key: "imported:" + a, user_key: "imported:" + a }),
      row(b, { user_key: "account:" + b }),
      row(c, { roles: ["cliente"] }),
      row("invalido"),
    ]));
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    expect(await screen.findByText(/4 usuário\(s\)/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Editar ficha" })).not.toBeInTheDocument();
    expect(screen.getByText(/consulta é somente leitura/)).toBeInTheDocument();
    expect(rpcMock).toHaveBeenCalledTimes(1);
  });

  it("cancela a edição ao mudar o filtro e não reabre automaticamente a ficha", async () => {
    rpcMock.mockImplementation((name: string) => Promise.resolve(name === "eut_admin_users_unified_360"
      ? result([row(a)]) : { data: [exactRow(a)], error: null }));
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    fireEvent.click(await screen.findByRole("button", { name: "Editar ficha" }));
    await screen.findByTestId("editor-exato");
    fireEvent.change(screen.getByRole("combobox", { name: "Situação" }), { target: { value: "ativo" } });
    expect(await screen.findByRole("button", { name: "Editar ficha" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByTestId("editor-exato")).not.toBeInTheDocument();
  });
});

describe("Painel 360° — gestão de identidade selecionada", () => {
  const accountId = "66666666-6666-4666-8666-666666666666";
  const portalId = "77777777-7777-4777-8777-777777777777";
  const customer = { user_key: "account:" + accountId, record_key: "account:" + accountId,
    auth_user_id: accountId, name: "Cliente sintético", roles: ["cliente"], status: "ATIVO" };
  const portal = { ...customer, record_key: "portal:" + portalId, name: "Técnico sintético", roles: ["tecnico"] };
  const legacy = { user_key: "wp:employer:321", record_key: "wp:employer:321", auth_user_id: null,
    name: "Contratante sintético", roles: ["cliente"], status: "ATIVO" };
  const page = (items: unknown[]) => ({ data: { total: items.length, items, next_cursor: null, has_more: false }, error: null });

  it("abre conta por UUID sem trocar a aba nem perder busca e situação; relê ao fechar", async () => {
    rpcMock.mockResolvedValue(page([customer]));
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    fireEvent.click(screen.getByRole("tab", { name: "Clientes" }));
    fireEvent.change(screen.getByRole("textbox", { name: /Buscar usuário/ }), { target: { value: "Cliente" } });
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Situação" }), { target: { value: "ativo" } });
    fireEvent.click(await screen.findByRole("button", { name: "Gerenciar conta" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByTestId("account-manager-stub")).toHaveTextContent(accountId);
    expect(window.location.search).toBe("?perfil=clientes");
    const before = rpcMock.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Voltar ao diretório de usuários" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("tab", { name: "Clientes" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("textbox", { name: /Buscar usuário/ })).toHaveValue("Cliente");
    expect(screen.getByRole("combobox", { name: "Situação" })).toHaveValue("ativo");
    await waitFor(() => expect(rpcMock.mock.calls.length).toBeGreaterThan(before));
    expect(rpcMock).toHaveBeenLastCalledWith("eut_admin_users_unified_360",
      expect.objectContaining({ _role: "cliente", _search: "Cliente", _state: "ativo" }));
  });

  it("abre perfil operacional e contratante WordPress com IDs distintos, sem encaminhar pelo nome", async () => {
    rpcMock.mockResolvedValue(page([portal, legacy]));
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    fireEvent.click(await screen.findByRole("button", { name: "Gerenciar ficha técnica" }));
    expect(await screen.findByTestId("portal-editor-stub")).toHaveTextContent(portalId);
    fireEvent.click(await screen.findByRole("button", { name: "Voltar ao diretório de usuários" }));
    fireEvent.click(await screen.findByRole("button", { name: "Gerenciar ficha histórica" }));
    expect(await screen.findByTestId("legacy-editor-stub")).toHaveTextContent("employer:321");
    expect(window.location.pathname).toBe("/admin/usuarios");
  });

  it("não libera gestão com identificador de conta divergente ou perfil histórico inválido", async () => {
    rpcMock.mockResolvedValue(page([{...customer, user_key: "account:" + portalId},
      {...legacy, user_key: "wp:employer:invalid", record_key: "wp:employer:invalid"}]));
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    await screen.findByText("Cliente sintético");
    expect(screen.queryByRole("button", { name: "Gerenciar conta" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Gerenciar ficha histórica" })).toBeNull();
  });
});

describe("Painel 360° — cadastro direto e convite de cliente", () => {
  const emptyPage = { data: { total: 0, items: [], has_more: false, next_cursor: null }, error: null };
  it("abre o editor manual apenas após consulta autorizada, conserva chave e atualiza a aba após salvar", async () => {
    rpcMock.mockImplementation((name: string) => Promise.resolve(name === "eut_admin_technician_registry_list"
      ? { data: [], error: null } : emptyPage));
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    fireEvent.click(screen.getByRole("tab", { name: "Técnicos" }));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar técnico" }));
    const dialog = await screen.findByRole("dialog", { name: "Novo técnico" });
    const editor = await within(dialog).findByTestId("novo-tecnico-stub");
    const key = editor.querySelector("span")?.textContent;
    expect(key).toMatch(/^manual:[0-9a-f]{4}(?:-[0-9a-f]{4}){7}$/i);
    expect(rpcMock).toHaveBeenCalledWith("eut_admin_technician_registry_list", { _search: "", _limit: 1, _offset: 0 });
    const before = rpcMock.mock.calls.filter(([name]) => name === "eut_admin_users_unified_360").length;
    fireEvent.click(within(editor).getByRole("button", { name: "Salvar ficha sintética" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByText("Ficha salva e conferida")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Técnicos" })).toHaveAttribute("aria-selected", "true");
    await waitFor(() => expect(rpcMock.mock.calls.filter(([name]) => name === "eut_admin_users_unified_360").length).toBeGreaterThan(before));
    expect(rpcMock).not.toHaveBeenCalledWith("eut_admin_technician_record_save", expect.anything());
  });
  it("falha fechada quando a consulta de cadastro não é autorizada e permite tentar leitura novamente", async () => {
    let calls = 0;
    rpcMock.mockImplementation((name: string) => Promise.resolve(name === "eut_admin_technician_registry_list"
      ? ++calls === 1 ? { data: null, error: { code: "42501" } } : { data: [], error: null } : emptyPage));
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    fireEvent.click(screen.getByRole("button", { name: "Adicionar técnico" }));
    const dialog = await screen.findByRole("dialog", { name: "Novo técnico" });
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Nenhuma gravação foi liberada");
    expect(within(dialog).queryByTestId("novo-tecnico-stub")).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Tentar novamente" }));
    expect(await within(dialog).findByTestId("novo-tecnico-stub")).toBeInTheDocument();
    expect(calls).toBe(2);
  });
  it("oferece apenas convite na aba de clientes e não oferece cadastro de administradores", async () => {
    rpcMock.mockImplementation((name: string) => Promise.resolve(name === "eut_admin_member_invites_snapshot"
      ? { data: { invites: [] }, error: null } : emptyPage));
    rangeMock.mockResolvedValue({ data: [], count: 0, error: null });
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    fireEvent.click(screen.getByRole("tab", { name: "Clientes" }));
    expect(screen.queryByRole("button", { name: "Adicionar técnico" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Convidar cliente" }));
    const dialog = await screen.findByRole("dialog", { name: "Convidar cliente" });
    expect(await within(dialog).findByRole("combobox", { name: "Tipo de conta" })).toHaveValue("cliente");
    expect(within(dialog).getByRole("combobox", { name: "Tipo de conta" })).toBeDisabled();
    expect(within(dialog).getByText(/só é criada e vinculada após confirmação/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Voltar ao diretório de usuários" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole("tab", { name: "Admins" }));
    expect(screen.queryByRole("button", { name: "Convidar cliente" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Adicionar técnico" })).not.toBeInTheDocument();
    expect(rpcMock.mock.calls.some(([name]) => name === "eut_admin_member_invite_action")).toBe(false);
  });
});

describe("Painel 360° — pesquisa, ordenação e paginação reais", () => {
  const rows = Array.from({ length: 20 }, (_, index) => ({
    user_key: "registry:" + index, record_key: "registry:" + index,
    auth_user_id: null, name: "Pessoa " + String(index).padStart(2, "0"),
    roles: ["tecnico"], status: "ATIVO", city: "Curitiba", uf: "PR",
  }));
  const cursor = { after_name: "pessoa 19", after_key: "registry:19" };
  const last = { ...rows[0], user_key: "registry:20", record_key: "registry:20", name: "Pessoa final", city: null, region: "Região Metropolitana" };
  const result = (items: unknown[], total = items.length, next: typeof cursor | null = null) => ({
    data: { items, total, has_more: Boolean(next), next_cursor: next }, error: null,
  });
  it("consulta por cursor no servidor, mantém filtros e tamanho e volta à primeira página", async () => {
    rpcMock.mockImplementation((_name: string, args: { _limit: number; _after_key: string | null }) =>
      Promise.resolve(args._limit === 20 && !args._after_key ? result(rows, 21, cursor)
        : args._after_key ? result([last], 21) : result(rows)));
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    await screen.findByText(/20 usuário\(s\)/);
    fireEvent.change(screen.getByRole("textbox", { name: /Buscar usuário/ }), { target: { value: " Curitiba " } });
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Situação" }), { target: { value: "ativo" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Por página" }), { target: { value: "20" } });
    expect(await screen.findByText(/21 usuário\(s\) · página 1 de 2 · 20 exibido/)).toBeInTheDocument();
    expect(screen.getByText("Ordenação: nome A–Z (lista completa)")).toBeInTheDocument();
    expect(rpcMock).toHaveBeenLastCalledWith("eut_admin_users_unified_360", {
      _search: "Curitiba", _state: "ativo", _role: "todos", _limit: 20, _after_name: null, _after_key: null,
    });
    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    expect(await screen.findByText("Pessoa final")).toBeInTheDocument();
    expect(screen.getByText("Região de referência: Região Metropolitana")).toBeInTheDocument();
    expect(screen.queryByText("Pessoa 00")).not.toBeInTheDocument();
    expect(rpcMock).toHaveBeenLastCalledWith("eut_admin_users_unified_360", expect.objectContaining({
      _search: "Curitiba", _state: "ativo", _limit: 20, _after_name: cursor.after_name, _after_key: cursor.after_key,
    }));
    fireEvent.click(screen.getByRole("button", { name: "Anterior" }));
    await screen.findByText("Pessoa 00");
    expect(rpcMock).toHaveBeenLastCalledWith("eut_admin_users_unified_360", expect.objectContaining({ _after_key: null }));
    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    await screen.findByText("Pessoa final");
    fireEvent.click(screen.getByRole("button", { name: "Primeira" }));
    await screen.findByText("Pessoa 00");
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    await waitFor(() => expect(rpcMock).toHaveBeenLastCalledWith("eut_admin_users_unified_360", {
      _search: "", _state: "todos", _role: "todos", _limit: 20, _after_name: null, _after_key: null,
    }));
    expect(screen.getByRole("textbox", { name: /Buscar usuário/ })).toHaveValue("");
    expect(screen.getByRole("combobox", { name: "Por página" })).toHaveValue("20");
  });
  it("descarta os cursores de uma página avançada ao atualizar a lista, mantendo os filtros", async () => {
    rpcMock.mockImplementation((_name: string, args: { _limit: number; _after_key: string | null }) =>
      Promise.resolve(args._after_key ? result([last], 21)
        : args._limit === 20 ? result(rows, 21, cursor) : result(rows)));
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    fireEvent.change(screen.getByRole("textbox", { name: /Buscar usuário/ }), { target: { value: "Curitiba" } });
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Situação" }), { target: { value: "ativo" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Por página" }), { target: { value: "20" } });
    await screen.findByText(/21 usuário\(s\) · página 1/);
    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    await screen.findByText("Pessoa final");
    const before = rpcMock.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Atualizar lista" }));
    await screen.findByText("Pessoa 00");
    expect(rpcMock.mock.calls.slice(before)).toEqual([["eut_admin_users_unified_360", {
      _search: "Curitiba", _state: "ativo", _role: "todos", _limit: 20, _after_name: null, _after_key: null,
    }]]);
    expect(screen.getByRole("button", { name: "Primeira" })).toBeDisabled();
  });

  it("retorna à primeira página após a gestão de conta mesmo quando a antiga página ainda tem resultados", async () => {
    const accountId = "66666666-6666-4666-8666-666666666666";
    const account = { ...last, user_key: "account:" + accountId, record_key: "account:" + accountId,
      auth_user_id: accountId, roles: ["cliente"] };
    rpcMock.mockImplementation((_name: string, args: { _limit: number; _after_key: string | null }) =>
      Promise.resolve(args._after_key ? result([account], 21)
        : args._limit === 20 ? result(rows, 21, cursor) : result(rows)));
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    fireEvent.change(screen.getByRole("combobox", { name: "Por página" }), { target: { value: "20" } });
    await screen.findByText(/21 usuário\(s\) · página 1/);
    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    fireEvent.click(await screen.findByRole("button", { name: "Gerenciar conta" }));
    expect(await screen.findByTestId("account-manager-stub")).toHaveTextContent(accountId);
    const before = rpcMock.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Voltar ao diretório de usuários" }));
    await screen.findByText("Pessoa 00");
    expect(rpcMock.mock.calls.slice(before)).toEqual([["eut_admin_users_unified_360", {
      _search: "", _state: "todos", _role: "todos", _limit: 20, _after_name: null, _after_key: null,
    }]]);
    expect(screen.queryByText("Pessoa final")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Primeira" })).toBeDisabled();
  });
  it("revalida desde o início após salvar ficha técnica na página seguinte e preserva o recibo", async () => {
    const technicianId = "33333333-3333-4333-8333-333333333333";
    const technician = { ...last, user_key: "registry:" + technicianId, record_key: "registry:" + technicianId };
    rpcMock.mockImplementation((name: string, args: { _limit: number; _after_key: string | null }) => {
      if (name === "eut_admin_technician_registry_list") return Promise.resolve({
        data: [{ technician_id: technicianId, display_name: technician.name, origin: "manual",
          source_id: "sintetico", updated_at: "2026-11-28T01:00:00Z", total_count: 1 }], error: null,
      });
      return Promise.resolve(args._after_key ? result([technician], 21)
        : args._limit === 20 ? result(rows, 21, cursor) : result(rows));
    });
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    fireEvent.change(screen.getByRole("combobox", { name: "Por página" }), { target: { value: "20" } });
    await screen.findByText(/21 usuário\(s\) · página 1/);
    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    fireEvent.click(await screen.findByRole("button", { name: "Editar ficha" }));
    const editor = await screen.findByTestId("editor-exato");
    expect(editor).toHaveTextContent(technicianId);
    fireEvent.click(within(editor).getByRole("button", { name: "Salvar ficha sintética" }));
    await screen.findByText("Pessoa 00");
    expect(screen.getByText("Ficha salva e conferida")).toBeInTheDocument();
    expect(rpcMock).toHaveBeenLastCalledWith("eut_admin_users_unified_360",
      expect.objectContaining({ _after_name: null, _after_key: null, _limit: 20 }));
  });
  it("descarta resposta antiga e não mostra ações ou registros de outra pesquisa", async () => {
    const delayed = deferred<ReturnType<typeof result>>();
    rpcMock.mockImplementationOnce(() => delayed.promise).mockResolvedValue(result([last]));
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    fireEvent.change(screen.getByRole("textbox", { name: /Buscar usuário/ }), { target: { value: "final" } });
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
    await screen.findByText("Pessoa final");
    await act(async () => { delayed.resolve(result(rows)); });
    expect(screen.queryByText("Pessoa 00")).not.toBeInTheDocument();
    expect(screen.getByText("Pessoa final")).toBeInTheDocument();
  });
  it("rejeita cursor inconsistente e permite reconsulta autorizada sem ações obsoletas", async () => {
    rpcMock.mockResolvedValueOnce({ data: { total: 31, items: rows, has_more: true, next_cursor: null }, error: null })
      .mockResolvedValueOnce(result([last]));
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    await screen.findByRole("alert");
    expect(screen.getByRole("button", { name: "Próxima" })).toBeDisabled();
    expect(screen.queryByText("Pessoa 00")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByText("Pessoa final")).toBeInTheDocument();
  });
  it("após resultado vazio em cursor avançado retorna à primeira página sem perder filtros", async () => {
    rpcMock.mockImplementation((_name: string, args: { _limit: number; _after_key: string | null }) =>
      Promise.resolve(args._after_key ? result([], 20) : args._limit === 20 ? result(rows, 21, cursor) : result(rows)));
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    fireEvent.change(screen.getByRole("combobox", { name: "Por página" }), { target: { value: "20" } });
    await screen.findByText(/21 usuário\(s\) · página 1/);
    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    await waitFor(() => expect(rpcMock.mock.calls.some(([, args]) => args._after_key === cursor.after_key)).toBe(true));
    await screen.findByText("Pessoa 00");
    expect(rpcMock).toHaveBeenLastCalledWith("eut_admin_users_unified_360", expect.objectContaining({ _after_key: null, _limit: 20 }));
    expect(screen.getByRole("button", { name: "Primeira" })).toBeDisabled();
  });
  it("ordena administradores pela criação no servidor com desempate por ID e ajusta o limite", async () => {
    rpcMock.mockResolvedValue(result([]));
    rangeMock.mockResolvedValue({ data: roles, count: 105, error: null });
    profilesMock.mockResolvedValue({ data: [], error: null });
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    fireEvent.click(screen.getByRole("tab", { name: "Admins" }));
    await screen.findByText(/105 administrador\(es\) · página 1/);
    expect(orderMock).toHaveBeenCalledWith("created_at", { ascending: false });
    expect(orderMock).toHaveBeenCalledWith("user_id", { ascending: true });
    fireEvent.change(screen.getByRole("combobox", { name: "Ordenação" }), { target: { value: "antigos" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Por página" }), { target: { value: "50" } });
    await screen.findByText(/105 administrador\(es\) · página 1 de 3/);
    expect(orderMock).toHaveBeenCalledWith("created_at", { ascending: true });
    expect(rangeMock).toHaveBeenLastCalledWith(0, 49);
    fireEvent.click(screen.getByRole("button", { name: "Próximo" }));
    await screen.findByText(/105 administrador\(es\) · página 2 de 3/);
    expect(rangeMock).toHaveBeenLastCalledWith(50, 99);
  });
});

describe("Reconciliação R2 — ficha de cliente e gestão exata coexistem", () => {
  const clientId = "88888888-8888-4888-8888-888888888888";
  const accountId = "99999999-9999-4999-8999-999999999999";
  const row = { user_key: "client-record:" + clientId, record_key: "client-record:" + clientId,
    auth_user_id: null, name: "Cliente manual sintético", roles: ["cliente"], status: "ATIVO",
    origin: "manual", revision: 1, archived: false };
  const account = { user_key: "account:" + accountId, record_key: "account:" + accountId,
    auth_user_id: accountId, name: "Conta sintética", roles: ["cliente"], status: "ATIVO" };
  const result = (items: unknown[]) => ({ data: { items, total: items.length, has_more: false, next_cursor: null }, error: null });

  it("preserva a flag e não oferece CRUD manual antes de autorização da API", async () => {
    rpcMock.mockResolvedValue(result([row]));
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    await screen.findByText(row.name);
    expect(screen.queryByRole("button", { name: "Adicionar cliente" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Editar ficha de cliente" })).toBeNull();
  });

  it("edita cliente exclusivamente por UUID da ficha, mantém a conta exata e relê a busca", async () => {
    clientFlag.enabled = true;
    rpcMock.mockResolvedValue(result([row, account, {...row, name: "Identidade divergente", user_key: "imported:" + clientId}]));
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    fireEvent.click(screen.getByRole("tab", { name: "Clientes" }));
    await screen.findByText(row.name);
    fireEvent.change(screen.getByPlaceholderText("Nome, ID, telefone, e-mail ou cidade"), { target: { value: "Cliente" } });
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
    const edits = await screen.findAllByRole("button", { name: "Editar ficha de cliente" });
    expect(edits).toHaveLength(1);
    fireEvent.click(edits[0]!);
    expect(screen.getByTestId("client-record-stub")).toHaveTextContent(clientId);
    fireEvent.click(screen.getByRole("button", { name: "Confirmar ficha sintética de cliente" }));
    expect(screen.queryByTestId("client-record-stub")).toBeNull();
    await waitFor(() => expect(rpcMock).toHaveBeenLastCalledWith("eut_admin_users_unified_360",
      expect.objectContaining({ _search: "Cliente", _role: "cliente", _after_key: null })));
    const manage = await screen.findByRole("button", { name: "Gerenciar conta" });
    fireEvent.click(manage);
    expect(await screen.findByTestId("account-manager-stub")).toHaveTextContent(accountId);
    fireEvent.click(screen.getByRole("button", { name: "Voltar ao diretório de usuários" }));
    expect(screen.getByRole("tab", { name: "Clientes" })).toHaveAttribute("aria-selected", "true");
  });
});

describe("Painel 360° — visões da mesma consulta canônica (A3)", () => {
  const preference = "eut-admin-users-view-v1";
  const id = "66666666-6666-4666-8666-666666666666";
  const account = {
    user_key: "account:" + id, record_key: "account:" + id, auth_user_id: id,
    name: "Pessoa Sintética", roles: ["cliente", "tecnico"], status: "ATIVO",
    email: "synthetic@example.invalid", city: "Curitiba", uf: "PR",
  };
  const page = (items: unknown[], total = items.length, next: null | { after_name: string; after_key: string } = null) =>
    ({ data: { total, items, next_cursor: next, has_more: next !== null }, error: null });

  it("alterna tabela, cards e lista sem nova consulta, sem duplicar identidades e preserva filtros/cursor", async () => {
    const first = Array.from({ length: 30 }, (_, i) => ({
      ...account, name: "Pessoa " + String(i).padStart(2, "0"),
      user_key: "imported:fixture:" + i, record_key: "imported:fixture:" + i, auth_user_id: null,
    }));
    const next = { after_name: "pessoa 29", after_key: first[29]!.user_key };
    rpcMock.mockImplementation((_, args) => Promise.resolve(
      args._after_key ? page([account], 31) : page(first, 31, next),
    ));
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    fireEvent.change(screen.getByRole("textbox", { name: /Buscar usuário/ }), { target: { value: "Pessoa" } });
    fireEvent.click(screen.getByRole("button", { name: /^Buscar$/ }));
    fireEvent.change(screen.getByRole("combobox", { name: "Situação" }), { target: { value: "ativo" } });
    await screen.findByText(/31 usuário\(s\) · página 1 de 2/);
    fireEvent.click(screen.getByRole("button", { name: /^Próxima$/ }));
    await screen.findByRole("heading", { name: account.name });
    const calls = rpcMock.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Tabela compacta" }));
    const table = screen.getByRole("table", { name: "Usuários unificados" });
    expect(within(table).getAllByRole("row")).toHaveLength(2);
    expect(within(table).getByRole("rowheader")).toHaveTextContent(account.name);
    expect(within(table).getByRole("button", { name: "Gerenciar conta" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Cards$/ }));
    expect(within(screen.getByRole("list", { name: "Cards de usuários" })).getAllByRole("listitem")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Lista detalhada" }));
    expect(within(screen.getByRole("list", { name: "Lista detalhada de usuários" })).getAllByRole("listitem")).toHaveLength(1);
    expect(rpcMock).toHaveBeenCalledTimes(calls);
    expect(screen.getByText(/31 usuário\(s\) · página 2 de 2/)).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /Buscar usuário/ })).toHaveValue("Pessoa");
    expect(screen.getByRole("combobox", { name: "Situação" })).toHaveValue("ativo");
    expect(localStorage.getItem(preference)).toBe("list");
    fireEvent.click(screen.getByRole("button", { name: "Gerenciar conta" }));
    expect(await screen.findByTestId("account-manager-stub")).toHaveTextContent(id);
  });

  it("restaura somente preferência válida e mantém permissões por identidade", async () => {
    localStorage.setItem(preference, "table");
    const orphan = { ...account, name: "Importado sem vínculo", auth_user_id: null,
      record_key: "imported:1", user_key: "imported:1" };
    rpcMock.mockResolvedValue(page([orphan]));
    const { unmount } = render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    const table = await screen.findByRole("table", { name: "Usuários unificados" });
    expect(await within(table).findByText(/consulta é somente leitura/)).toBeInTheDocument();
    expect(within(table).queryByRole("button", { name: "Gerenciar conta" })).not.toBeInTheDocument();
    unmount();
    localStorage.setItem(preference, "invalido");
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    expect(screen.getByRole("button", { name: "Lista detalhada" })).toHaveAttribute("aria-pressed", "true");
  });

  it("não perde editor de registro ao mudar visão e executa ação pelo UUID exato", async () => {
    const record = { ...account, user_key: "registry:" + id, record_key: "registry:" + id,
      auth_user_id: null, roles: ["tecnico"] };
    rpcMock.mockImplementation((name: string) => Promise.resolve(name === "eut_admin_users_unified_360"
      ? page([record]) : { data: [{ technician_id: id, display_name: account.name,
        origin: "manual", source_id: "synthetic:" + id, updated_at: "2026-11-28T01:00:00Z", total_count: 1 }], error: null }));
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    fireEvent.click(await screen.findByRole("button", { name: "Tabela compacta" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Região" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Editar ficha$/ }));
    const editor = await screen.findByTestId("editor-exato");
    expect(editor).toHaveTextContent(id);
    expect(screen.getByRole("button", { name: /^Cards$/ })).toBeDisabled();
    expect(editor.closest("td")).toHaveAttribute("colspan", "4");
    expect(screen.getByRole("checkbox", { name: "Contatos" })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: "Região" })).toBeDisabled();
    fireEvent.click(within(editor).getByRole("button", { name: "Salvar ficha sintética" }));
    expect(await screen.findByText("Ficha salva e conferida")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Cards$/ })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Tabela compacta" })).toHaveAttribute("aria-pressed", "true");
  });

  it("configura colunas sem reconsultar a RPC nem ocultar identidade, situação ou gestão", async () => {
    rpcMock.mockResolvedValue(page([account]));
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    await screen.findByRole("heading", { name: account.name });
    const calls = rpcMock.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Tabela compacta" }));
    const table = screen.getByRole("table", { name: "Usuários unificados" });
    expect(within(table).getAllByRole("columnheader")).toHaveLength(5);
    fireEvent.click(screen.getByRole("checkbox", { name: "Contatos" }));
    expect(within(table).queryByRole("columnheader", { name: "Contatos" })).not.toBeInTheDocument();
    expect(within(table).queryByText(/synthetic@example.invalid/)).not.toBeInTheDocument();
    expect(within(table).getByText("Curitiba / PR")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "Região" }));
    expect(within(table).queryByRole("columnheader", { name: "Região" })).not.toBeInTheDocument();
    expect(within(table).getAllByRole("columnheader")).toHaveLength(3);
    expect(within(table).getByRole("rowheader")).toHaveTextContent(account.name);
    expect(within(table).getByText("ATIVO")).toBeInTheDocument();
    expect(within(table).getByRole("button", { name: "Gerenciar conta" })).toBeInTheDocument();
    expect(localStorage.getItem("eut-admin-users-columns-v1")).toBe("essential");
    fireEvent.click(screen.getByRole("button", { name: "Lista detalhada" }));
    expect(screen.getByText(/synthetic@example.invalid/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tabela compacta" }));
    expect(screen.getByRole("checkbox", { name: "Contatos" })).not.toBeChecked();
    fireEvent.click(screen.getByRole("checkbox", { name: "Contatos" }));
    expect(within(screen.getByRole("table", { name: "Usuários unificados" })).getAllByRole("columnheader")).toHaveLength(4);
    expect(localStorage.getItem("eut-admin-users-columns-v1")).toBe("contacts");
    expect(rpcMock).toHaveBeenCalledTimes(calls);
  });

  it("restaura apenas um valor de preferência permitido e volta às cinco colunas quando inválido", async () => {
    localStorage.setItem(preference, "table");
    localStorage.setItem("eut-admin-users-columns-v1", "locality");
    rpcMock.mockResolvedValue(page([account]));
    const first = render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    const table = await screen.findByRole("table", { name: "Usuários unificados" });
    expect(within(table).getAllByRole("columnheader")).toHaveLength(4);
    expect(screen.getByRole("checkbox", { name: "Região" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Contatos" })).not.toBeChecked();
    first.unmount();
    localStorage.setItem("eut-admin-users-columns-v1", "invalido");
    render(<AdminUsersHub adminOwnerId="admin-sintetico" />);
    expect(within(await screen.findByRole("table", { name: "Usuários unificados" })).getAllByRole("columnheader")).toHaveLength(5);
  });
});
