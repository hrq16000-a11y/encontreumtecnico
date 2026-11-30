import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...props }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...props}>{children}</a>
  ),
}));

import { CookieNotice } from "./cookie-notice";

const KEY = "eut-cookie-consent";
const denied = { necessary: true, functional: false, analytics: false, advertising: false, presence: false };
const allowed = { necessary: true, functional: true, analytics: true, advertising: true, presence: true };

function notice() {
  return screen.getByRole("dialog", { name: "Aviso de cookies" });
}

beforeEach(() => {
  localStorage.clear();
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { value: vi.fn(), configurable: true });
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("CookieNotice official flow layout", () => {
  it("does not cover the page or demand a decision on arrival", () => {
    render(<><CookieNotice presentation="inline" /><main id="conteudo-principal" tabIndex={-1}><button>Buscar</button></main></>);
    expect(notice()).not.toHaveClass("fixed");
    expect(notice().nextElementSibling).toBe(screen.getByRole("main"));
    expect(within(notice()).getByRole("button", { name: "Personalizar" })).toBeVisible();
    expect(within(notice()).getByRole("button", { name: "Rejeitar" })).toBeVisible();
    expect(within(notice()).getByRole("button", { name: "Aceitar todos" })).toBeVisible();
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(HTMLElement.prototype.scrollIntoView).not.toHaveBeenCalled();
    expect(document.activeElement).not.toBe(notice());
    expect(screen.getByRole("button", { name: "Buscar" })).toBeEnabled();
  });

  it.each([["Rejeitar", denied], ["Aceitar todos", allowed]] as const)(
    "persists only the explicit choice %s and emits the canonical event",
    (action, expected) => {
      const changed = vi.fn();
      window.addEventListener("eut-consent-changed", changed);
      try {
        render(<CookieNotice presentation="inline" />);
        expect(changed).not.toHaveBeenCalled();
        fireEvent.click(within(notice()).getByRole("button", { name: action }));
        expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual(expected);
        expect(changed).toHaveBeenCalledTimes(1);
        expect(screen.queryByRole("dialog", { name: "Aviso de cookies" })).toBeNull();
      } finally {
        window.removeEventListener("eut-consent-changed", changed);
      }
    },
  );

  it("keeps optional categories separate and restores the footer trigger after saving", () => {
    localStorage.setItem(KEY, JSON.stringify({ ...denied, functional: true, advertising: true }));
    render(<><CookieNotice presentation="inline" /><button onClick={() => window.dispatchEvent(new Event("eut-open-cookie-preferences"))}>Preferências de cookies</button></>);
    expect(screen.queryByRole("dialog")).toBeNull();
    const trigger = screen.getByRole("button", { name: "Preferências de cookies" });
    trigger.focus();
    fireEvent.click(trigger);
    expect(notice()).toHaveFocus();
    expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalledWith({ block: "start", behavior: "auto" });
    expect(within(notice()).getByLabelText("Necessários (sempre ativos)")).toBeDisabled();
    expect(within(notice()).getByLabelText("Funcionais")).toBeChecked();
    expect(within(notice()).getByLabelText("Análise")).not.toBeChecked();
    expect(within(notice()).getByLabelText(/Publicidade/)).toBeChecked();
    fireEvent.click(within(notice()).getByLabelText(/Publicidade/));
    fireEvent.click(within(notice()).getByLabelText("Análise"));
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({ ...denied, functional: true, advertising: true });
    fireEvent.click(within(notice()).getByRole("button", { name: "Salvar minhas preferências" }));
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({ ...denied, functional: true, analytics: true });
    expect(trigger).toHaveFocus();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("retains the frozen LP default without moving focus or scrolling", () => {
    render(<CookieNotice />);
    expect(notice()).toHaveClass("fixed", "bottom-0", "z-50");
    act(() => window.dispatchEvent(new Event("eut-open-cookie-preferences")));
    expect(within(notice()).getByRole("button", { name: "Salvar minhas preferências" })).toBeVisible();
    expect(HTMLElement.prototype.scrollIntoView).not.toHaveBeenCalled();
  });
});
