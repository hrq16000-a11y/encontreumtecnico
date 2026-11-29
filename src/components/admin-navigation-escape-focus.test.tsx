// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
          <div data-testid="global-search-layer" className="fixed z-50">
            <button type="button">Busca global em diálogo</button>
          </div>,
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
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
});
afterEach(cleanup);

describe("menu administrativo móvel: retorno de foco", () => {
  it("fecha com Escape e devolve foco ao acionador quando o filtro estava focado", async () => {
    render(<AdminNavigation active="tecnicos" />);
    const toggle = screen.getByRole("button", { name: /Menu administrativo/ });
    fireEvent.click(toggle);
    await waitFor(() => expect(document.body.style.overflow).toBe("hidden"));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Fechar menu administrativo" })));
    expect(toggle.getAttribute("aria-expanded")).toBe("true");

    const filter = screen.getByRole("searchbox", { name: "Filtrar módulos do menu" });
    filter.focus();
    expect(document.activeElement).toBe(filter);
    fireEvent.keyDown(filter, { key: "Escape", bubbles: true });

    await waitFor(() => expect(toggle.getAttribute("aria-expanded")).toBe("false"));
    await waitFor(() => expect(document.activeElement).toBe(toggle));
  });

  it("não interfere em Escape dentro do diálogo de busca renderizado em portal", async () => {
    render(<AdminNavigation active="tecnicos" />);
    const toggle = screen.getByRole("button", { name: /Menu administrativo/ });
    fireEvent.click(toggle);
    await waitFor(() => expect(document.body.style.overflow).toBe("hidden"));
    fireEvent.click(screen.getByRole("button", { name: "Busca global" }));
    const outside = screen.getByRole("button", { name: "Busca global em diálogo" });
    outside.focus();
    fireEvent.keyDown(outside, { key: "Escape", bubbles: true });

    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(outside);
  });

  it("mantém a busca global acima do drawer móvel", async () => {
    render(<AdminNavigation active="tecnicos" />);
    fireEvent.click(screen.getByRole("button", { name: /Menu administrativo/ }));
    await waitFor(() => expect(document.body.style.overflow).toBe("hidden"));

    const drawer = screen.getByRole("dialog", { name: "Menu administrativo" });
    expect(drawer.className).toContain("z-[1]");
    expect(drawer.parentElement?.className).toContain("z-[40]");
    expect(screen.getByRole("button", { name: "Fechar menu administrativo pelo fundo" }).className).toContain("z-[0]");
    fireEvent.click(screen.getByRole("button", { name: "Busca global" }));
    expect(screen.getByTestId("global-search-layer").className).toContain("z-50");
  });

  it("trava a rolagem de fundo e libera ao fechar pelo backdrop", async () => {
    render(<AdminNavigation active="tecnicos" />);
    const toggle = screen.getByRole("button", { name: /Menu administrativo/ });
    fireEvent.click(toggle);

    await waitFor(() => expect(document.body.style.overflow).toBe("hidden"));
    expect(screen.getByRole("dialog", { name: "Menu administrativo" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fechar menu administrativo pelo fundo" }));

    await waitFor(() => expect(toggle.getAttribute("aria-expanded")).toBe("false"));
    await waitFor(() => expect(document.body.style.overflow).toBe(""));
    await waitFor(() => expect(document.activeElement).toBe(toggle));
  });

  it("mantém o foco dentro do drawer com Tab e Shift+Tab", async () => {
    render(<AdminNavigation active="tecnicos" />);
    const toggle = screen.getByRole("button", { name: /Menu administrativo/ });
    fireEvent.click(toggle);
    await waitFor(() => expect(document.body.style.overflow).toBe("hidden"));
    const drawer = screen.getByRole("dialog", { name: "Menu administrativo" });
    const focusable = Array.from(
      drawer.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => !element.closest("[hidden]"));
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    expect(first).toBeDefined();
    expect(last).toBeDefined();
    if (!first || !last) return;

    last.focus();
    fireEvent.keyDown(last, { key: "Tab", bubbles: true });
    expect(document.activeElement).toBe(first);

    first.focus();
    fireEvent.keyDown(first, { key: "Tab", shiftKey: true, bubbles: true });
    expect(document.activeElement).toBe(last);
  });

  it("libera a rolagem e o foco preso ao entrar no breakpoint desktop", async () => {
    render(<AdminNavigation active="tecnicos" />);
    const toggle = screen.getByRole("button", { name: /Menu administrativo/ });
    fireEvent.click(toggle);
    await waitFor(() => expect(document.body.style.overflow).toBe("hidden"));

    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1280 });
    fireEvent(window, new Event("resize"));

    await waitFor(() => expect(toggle.getAttribute("aria-expanded")).toBe("false"));
    await waitFor(() => expect(document.body.style.overflow).toBe(""));
    expect(screen.queryByRole("dialog", { name: "Menu administrativo" })).toBeNull();
    const desktopNav = screen.getByRole("navigation", { name: "Menu administrativo" });
    await waitFor(() => expect(document.activeElement).toBe(desktopNav));
  });
});
