// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { AnchorHTMLAttributes } from "react";
import type { User } from "@supabase/supabase-js";

const mocks = vi.hoisted(() => ({
  signOut: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signOut: mocks.signOut } },
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) => (
    <a href={to} {...props} />
  ),
  useNavigate: () => mocks.navigate,
}));

vi.mock("@/lib/google-identity-hint", () => ({
  googleIdentityHint: () => ({
    fullName: "Administrador EUT",
    firstName: "Administrador",
    lastName: "EUT",
    email: "admin@example.com",
    avatarUrl: null,
    googleConnected: true,
    emailConfirmed: true,
  }),
}));

import { AdminShell } from "./admin-shell";

const user = {
  id: "admin-user",
  email: "admin@example.com",
  user_metadata: {},
  app_metadata: {},
  identities: [],
} as unknown as User;

describe("AdminShell", () => {
  beforeEach(() => {
    mocks.signOut.mockReset().mockResolvedValue({ error: null });
    mocks.navigate.mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => cleanup());

  it("renders the independent admin frame, breadcrumbs and site shortcut", () => {
    render(
      <AdminShell section="usuarios" user={user}>
        <p>Conteúdo administrativo</p>
      </AdminShell>,
    );

    expect(screen.getByRole("banner")).toHaveTextContent("Painel administrativo");
    expect(screen.getByRole("navigation", { name: "Caminho de navegação" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Usuários" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver site" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("button", { name: "Sair da administração" })).toBeInTheDocument();
    expect(screen.getByText("Conteúdo administrativo")).toBeInTheDocument();
  });

  it("ends only the local session and returns to sign-in", async () => {
    render(<AdminShell section="inicio" user={user}><p>Resumo</p></AdminShell>);
    fireEvent.click(screen.getByRole("button", { name: "Sair da administração" }));

    await waitFor(() => {
      expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
      expect(mocks.navigate).toHaveBeenCalledWith({ to: "/entrar", replace: true });
    });
  });

  it("keeps the user on the page and reports a real logout failure", async () => {
    mocks.signOut.mockResolvedValue({ error: new Error("offline") });
    render(<AdminShell section="inicio" user={user}><p>Resumo</p></AdminShell>);
    fireEvent.click(screen.getByRole("button", { name: "Sair da administração" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível encerrar a sessão.");
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
});
