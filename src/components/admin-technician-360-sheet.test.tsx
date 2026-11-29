// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
const { auditQueryMock, auditFromMock } = vi.hoisted(() => {
  const query = { select: vi.fn(), eq: vi.fn(), order: vi.fn(), limit: vi.fn() };
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.order.mockReturnValue(query);
  query.limit.mockResolvedValue({ data: [], error: null });
  return { auditQueryMock: query, auditFromMock: vi.fn(() => query) };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: auditFromMock },
}));
vi.mock("@/components/admin-technician-identity-editor", () => ({
  AdminTechnicianIdentityEditor: () => null,
}));


import { useState } from "react";
import { Sheet, SheetTrigger } from "@/components/ui/sheet";
import { AdminTechnician360SheetContent } from "./admin-technician-360-sheet";

vi.mock("@/components/admin-technician-contact-access", () => ({
  AdminTechnicianContactAccess: ({ recordKey }: { recordKey: string }) => (
    <span>Telefone do cadastro {recordKey}</span>
  ),
}));

const base = {
  key: "registry:teste-01",
  name: "Técnica Exemplo",
  location: "Curitiba/PR",
  specialty: "Informática",
  createdAt: "2026-11-10T12:00:00Z",
  updatedAt: "2026-11-11T12:00:00Z",
};

const registry = {
  technician_id: "tech-01",
  display_name: base.name,
  origin: "manual" as const,
  source_id: "manual:test-01",
  city_ibge_id: 4106902,
  ddd: "41",
  region_approx: "Curitiba e região",
  category_slugs: ["informatica"],
  service_slugs: ["manutencao-de-computadores"],
  admin_active: true,
  is_demo: false,
  archived: false,
  contact_last4: "11999998888", // Defensive: never show more than four digits, even with a malformed response.
  updated_at: "2026-11-11T12:00:00Z",
  total_count: 1,
};

function Fixture({
  status = "active",
  demo = false,
  archived = false,
  includeRegistry = true,
  wpPostId,
  portalId,
  onEdit = vi.fn(),
}: {
  status?: "active" | "inactive" | "review";
  demo?: boolean;
  archived?: boolean;
  includeRegistry?: boolean;
  wpPostId?: number;
  portalId?: string;
  onEdit?: () => void;
}) {
  const [open, setOpen] = useState(true);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button type="button">Ver ficha</button>
      </SheetTrigger>
      {open && (
        <AdminTechnician360SheetContent
          record={{
            ...base, demo,
            ...(includeRegistry ? { registry: { ...registry, archived } } : {}),
            ...(wpPostId !== undefined ? { wpPostId } : {}),
            ...(portalId ? { portalId } : {}),
          }}
          state={status}
          onEdit={onEdit}
        />
      )}
    </Sheet>
  );
}

beforeEach(() => {
  auditFromMock.mockClear();
  auditQueryMock.select.mockClear();
  auditQueryMock.eq.mockClear();
  auditQueryMock.order.mockClear();
  auditQueryMock.limit.mockReset().mockResolvedValue({ data: [], error: null });
});
afterEach(() => cleanup());

function openTab(name: string) {
  // Radix tabs activate on the primary mouse-down, as a real pointer click does.
  fireEvent.mouseDown(screen.getByRole("tab", { name }), { button: 0, ctrlKey: false });
}

describe("ficha administrativa 360°", () => {
  it("mostra dados existentes e o campo de telefone sem etapa de revelação", async () => {
    render(<Fixture />);
    expect(screen.getByRole("dialog", { name: /Ficha 360°/ })).toBeTruthy();
    expect(screen.getAllByText("Curitiba/PR").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Ativo").length).toBeGreaterThan(0);
    expect(screen.queryByText("11999998888")).toBeNull();

    openTab("Contato");
    expect(screen.getByText(/Telefone do cadastro registry:teste-01/)).toBeTruthy();
    expect(document.body.textContent).not.toContain("11999998888");

    openTab("Atuação");
    expect(screen.getByText("manutencao-de-computadores")).toBeTruthy();
    expect(screen.getAllByText(/região aproximada/).length).toBeGreaterThan(0);
    openTab("Histórico");
    expect(await screen.findByText(/Nenhum evento de auditoria encontrado/)).toBeTruthy();
    expect(screen.getByText(/Solicitações e interações de atendimento ainda não estão integradas/)).toBeTruthy();
  });

  it("consulta auditoria por identidade exata e não carrega estados internos ou contatos", async () => {
    auditQueryMock.limit.mockResolvedValue({
      data: [{
        id: 7, actor_id: "12345678-1234-1234-1234-123456789abc",
        action: "technician_comprehensive_edit",
        reason: "Revisão 41999998888 e teste@example.com",
        created_at: "2026-11-29T03:00:00Z",
        before_state: { phone: "41999998888" },
        after_state: { phone: "41999998888" },
      }],
      error: null,
    });
    render(<Fixture />);
    openTab("Histórico");
    expect(await screen.findByText("Cadastro 360° atualizado")).toBeTruthy();
    expect(screen.getByText(/Administrador · …789abc/)).toBeTruthy();
    expect(screen.getByText(/\[telefone oculto\].*\[e-mail oculto\]/)).toBeTruthy();
    expect(document.body.textContent).not.toContain("41999998888");
    expect(document.body.textContent).not.toContain("teste@example.com");
    expect(auditFromMock).toHaveBeenCalledWith("eut_admin_management_log");
    expect(auditQueryMock.select).toHaveBeenCalledWith("id,actor_id,action,reason,created_at");
    expect(auditQueryMock.eq).toHaveBeenNthCalledWith(1, "target_type", "technician");
    expect(auditQueryMock.eq).toHaveBeenNthCalledWith(2, "target_key", "tech-01");
    expect(auditQueryMock.order).toHaveBeenNthCalledWith(1, "created_at", { ascending: false });
    expect(auditQueryMock.order).toHaveBeenNthCalledWith(2, "id", { ascending: false });
    expect(auditQueryMock.limit).toHaveBeenCalledWith(20);
  });

  it("consulta a chave histórica WordPress sem correspondência por nome", async () => {
    render(<Fixture includeRegistry={false} wpPostId={42} />);
    openTab("Histórico");
    expect(await screen.findByText(/Nenhum evento de auditoria encontrado/)).toBeTruthy();
    expect(auditQueryMock.eq).toHaveBeenNthCalledWith(1, "target_type", "legacy_review");
    expect(auditQueryMock.eq).toHaveBeenNthCalledWith(2, "target_key", "wordpress_20261108:42");
  });

  it("não consulta auditoria de demonstrações nem de origem sem identidade", () => {
    render(<Fixture demo />);
    openTab("Histórico");
    expect(screen.getByText(/O histórico desta ficha não foi consultado/)).toBeTruthy();
    expect(auditFromMock).not.toHaveBeenCalled();
  });

  it("não consulta auditoria de uma origem ainda sem identidade vinculada", () => {
    render(<Fixture includeRegistry={false} />);
    openTab("Histórico");
    expect(screen.getByText(/Nenhuma correspondência por nome foi tentada/)).toBeTruthy();
    expect(auditFromMock).not.toHaveBeenCalled();
  });

  it("permite tentar novamente quando a consulta de auditoria falha", async () => {
    auditQueryMock.limit
      .mockResolvedValueOnce({ data: null, error: { message: "permission denied" } })
      .mockResolvedValueOnce({
        data: [{ id: 8, actor_id: "admin-123456", action: "technician_update", reason: "Ajuste", created_at: "2026-11-29T03:00:00Z" }],
        error: null,
      });
    render(<Fixture />);
    openTab("Histórico");
    expect(await screen.findByRole("alert")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByText("Dados do perfil atualizados")).toBeTruthy();
  });

  it("mantém a suspensão e bloqueia edição e contato de registros de demonstração", () => {
    render(<Fixture status="inactive" demo archived />);
    expect(screen.getAllByText("Suspenso / arquivado").length).toBeGreaterThan(0);
    expect(screen.getByText(/não altera suspensões nem restaura contatos/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Editar cadastro" })).toBeNull();
    openTab("Contato");
    expect(screen.queryByText(/Telefone do cadastro registry:teste-01/)).toBeNull();
  });

  it("não oferece edição de registro arquivado, mesmo fora de demonstração", () => {
    render(<Fixture status="inactive" archived />);
    expect(screen.queryByRole("button", { name: "Editar cadastro" })).toBeNull();
    expect(screen.getByText(/não altera suspensões nem restaura contatos/)).toBeTruthy();
  });

  it("aciona o editor existente e fecha pelo botão acessível", () => {
    const onEdit = vi.fn();
    render(<Fixture onEdit={onEdit} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar cadastro" }));
    expect(onEdit).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Fechar ficha" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Ver ficha" })).toBeTruthy();
  });

  it("fecha com Escape sem alterar o registro", () => {
    const onEdit = vi.fn();
    render(<Fixture onEdit={onEdit} />);
    fireEvent.keyDown(document, { key: "Escape", code: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onEdit).not.toHaveBeenCalled();
  });
});
