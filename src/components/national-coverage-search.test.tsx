import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { NationalCoverage } from "./national-coverage";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, search, children, ...props }: { to: string; search?: Record<string, string>; children: ReactNode }) =>
    <a href={to + (search ? "?" + new URLSearchParams(search) : "")} {...props}>{children}</a>,
}));

afterEach(cleanup);

describe("Índice nacional de localidades para pesquisa", () => {
  it("mantém o índice inicial e permite encontrar cidade sem acento, com UF e contexto intacto", () => {
    render(<NationalCoverage />);
    const field = screen.getByRole("searchbox", { name: "Encontre uma cidade para pesquisar" });
    expect(screen.getByRole("status").textContent).toContain("104 localidades para pesquisa");
    expect(screen.getByText("Todas as 27 capitais")).toBeTruthy();
    expect(screen.getByText("Cidades informadas para pesquisa")).toBeTruthy();
    fireEvent.change(field, { target: { value: "sao paulo/sp" } });
    const list = screen.getByRole("list", { name: "Localidades encontradas" });
    const links = within(list).getAllByRole("link");
    expect(links).toHaveLength(1);
    const result = within(list).getByRole("link");
    expect(result.textContent).toContain("São Paulo");
    const search = new URL(result.getAttribute("href")!, "https://example.invalid").searchParams;
    expect(search.get("cidade")).toBe("São Paulo");
    expect(search.get("uf")).toBe("SP");
    expect(search.get("especialidade")).toBe("Todas");
    expect(screen.getByRole("status").textContent).toContain("1 localidade para pesquisa encontrada");
  });
  it("interpreta a sigla UF sem misturar estados e não duplica cidades", () => {
    render(<NationalCoverage />);
    const field = screen.getByRole("searchbox");
    fireEvent.change(field, { target: { value: "pr" } });
    const list = screen.getByRole("list", { name: "Localidades encontradas" });
    const links = within(list).getAllByRole("link");
    expect(links).toHaveLength(9);
    expect(links.every(link => new URL(link.getAttribute("href")!, "https://example.invalid").searchParams.get("uf") === "PR")).toBe(true);
    fireEvent.change(field, { target: { value: "rio branco" } });
    expect(within(screen.getByRole("list", { name: "Localidades encontradas" })).getAllByRole("link")).toHaveLength(2); // Rio Branco/AC and Visconde do Rio Branco/MG.
    fireEvent.change(field, { target: { value: "rio branco ac" } });
    expect(within(screen.getByRole("list", { name: "Localidades encontradas" })).getAllByRole("link")).toHaveLength(1);
  });
  it("distingue vazio de indisponibilidade e restaura índice e foco sem consultar dados", () => {
    render(<NationalCoverage />);
    const field = screen.getByRole("searchbox");
    fireEvent.change(field, { target: { value: "cidade não listada".repeat(4) } });
    expect(screen.getByRole("status").textContent).toContain("0 localidades");
    expect(screen.getByText("Nenhuma localidade corresponde ao filtro.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Abrir busca geral de técnicos" }).getAttribute("href")).toBe("/tecnicos");
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtro" }));
    expect(document.activeElement).toBe(field);
    expect((field as HTMLInputElement).value).toBe("");
    expect(screen.getByRole("status").textContent).toContain("104 localidades para pesquisa");
    expect(screen.getByText("Todas as 27 capitais")).toBeTruthy();
  });
});
