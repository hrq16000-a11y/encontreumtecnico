// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", async () => {
  const React = await import("react");
  const FakeLink = React.forwardRef<HTMLAnchorElement, {
    to?: string;
    params?: object;
    activeOptions?: object;
    children?: React.ReactNode;
    [key: string]: unknown;
  }>(function FakeLink({ to, params: _params, activeOptions: _activeOptions, ...props }, ref) {
    return <a {...props} ref={ref} href={String(to ?? "#")} />;
  });
  return { Link: FakeLink, createLink: () => FakeLink };
});

vi.mock("@/components/admin-global-search", async () => {
  const React = await import("react");
  const { createPortal } = await import("react-dom");
  function FakeAdminGlobalSearch() {
    const [open, setOpen] = React.useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>Busca global</button>
        {open && createPortal(
          <button type="button">Busca global em diálogo</button>,
          document.body,
        )}
      </>
    );
  }
  return { AdminGlobalSearch: FakeAdminGlobalSearch };
});

import { AdminNavigation } from "./admin-navigation";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  document.body.style.overflow = "";
});
afterEach(cleanup);

describe("menu administrativo móvel: retorno de foco", () => {
  it("fecha com Escape e devolve foco ao acionador quando o filtro estava focado", () => {
    render(<AdminNavigation active="tecnicos" />);
    const toggle = screen.getByRole("button", { name: /Menu administrativo/ });
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");

    const filter = screen.getByRole("searchbox", { name: "Filtrar módulos do menu" });
    filter.focus();
    expect(document.activeElement).toBe(filter);
    fireEvent.keyDown(filter, { key: "Escape", bubbles: true });

    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(toggle);
  });

  it("não interfere em Escape dentro do diálogo de busca renderizado em portal", () => {
    render(<AdminNavigation active="tecnicos" />);
    const toggle = screen.getByRole("button", { name: /Menu administrativo/ });
    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole("button", { name: "Busca global" }));
    const outside = screen.getByRole("button", { name: "Busca global em diálogo" });
    outside.focus();
    fireEvent.keyDown(outside, { key: "Escape", bubbles: true });

    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(outside);
  });

  it("trava a rolagem de fundo e libera ao fechar pelo backdrop", () => {
    render(<AdminNavigation active="tecnicos" />);
    const toggle = screen.getByRole("button", { name: /Menu administrativo/ });
    fireEvent.click(toggle);

    expect(document.body.style.overflow).toBe("hidden");
    expect(screen.getByRole("dialog", { name: "Menu administrativo" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fechar menu administrativo pelo fundo" }));

    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(document.body.style.overflow).toBe("");
    expect(document.activeElement).toBe(toggle);
  });

  it("mantém o foco dentro do drawer com Tab e Shift+Tab", () => {
    render(<AdminNavigation active="tecnicos" />);
    const toggle = screen.getByRole("button", { name: /Menu administrativo/ });
    fireEvent.click(toggle);
    const drawer = screen.getByRole("dialog", { name: "Menu administrativo" });
    const focusable = Array.from(
      drawer.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => !element.closest("[hidden]"));
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    last.focus();
    fireEvent.keyDown(last, { key: "Tab", bubbles: true });
    expect(document.activeElement).toBe(first);

    first.focus();
    fireEvent.keyDown(first, { key: "Tab", shiftKey: true, bubbles: true });
    expect(document.activeElement).toBe(last);
  });
});
