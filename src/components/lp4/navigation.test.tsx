import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnchorHTMLAttributes } from "react";
import { Lp4Navigation } from "./navigation";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, search: _search, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string; search?: unknown }) => <a href={to} {...props} />,
}));
afterEach(cleanup);

describe("LP4 responsive navigation", () => {
  it("offers only existing destinations and a separate account action", () => {
    render(<Lp4Navigation />);
    const nav = within(screen.getByRole("navigation", { name: "Navegação principal" }));
    expect(nav.getByRole("link", {name: "Encontrar técnicos"})).toHaveAttribute("href", "/tecnicos");
    expect(nav.getByRole("link", {name: "Especialidades"})).toHaveAttribute("href", "/servicos");
    expect(nav.getByRole("link", {name: "Guias técnicos"})).toHaveAttribute("href", "/guias");
    expect(nav.getByRole("link", {name: "Custos"})).toHaveAttribute("href", "#lp4-custos");
    expect(nav.getByRole("link", {name: "Cobertura"})).toHaveAttribute("href", "/cobertura");
    expect(screen.getByRole("link", {name: "Minha conta"})).toHaveAttribute("href", "/entrar");
    expect(screen.getByRole("link", {name: "Sou técnico"})).toHaveAttribute("href", "/cadastro");
  });
  it("opens and closes the mobile disclosure, restores focus on Escape", () => {
    render(<Lp4Navigation />);
    const toggle = screen.getByRole("button", {name: "Abrir menu"});
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("navigation", {name: "Navegação mobile"})).not.toBeInTheDocument();
    fireEvent.click(toggle);
    const menu = screen.getByRole("navigation", {name: "Navegação mobile"});
    const link = within(menu).getByRole("link", {name: "Como funciona"});
    expect(link).toHaveAttribute("href", "/como-funciona");
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    link.focus();
    fireEvent.keyDown(link, {key: "Escape"});
    expect(toggle).toHaveFocus();
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(menu).not.toBeVisible();
  });
});
