// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import {
  REGIONAL_RECRUITMENT_UFS, RECRUITMENT_CITY_GROUPS, RECRUITMENT_CITY_COUNT,
  RecruitmentCoverageCallout,
} from "./recruitment-coverage-callout";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, search, children }: { to: string; search?: Record<string, string>; children: ReactNode }) =>
    <a href={to + (search ? "?" + new URLSearchParams(search).toString() : "")}>{children}</a>,
}));

afterEach(cleanup);

describe("recrutamento regional sem promessas de disponibilidade", () => {
  it("preserva as 65 cidades e a priorização dos cinco estados de abrangência", () => {
    expect(REGIONAL_RECRUITMENT_UFS).toEqual(["PR", "SC", "RS", "SP", "RJ"]);
    expect(RECRUITMENT_CITY_GROUPS).toHaveLength(18);
    expect(RECRUITMENT_CITY_COUNT).toBe(65);
    const ids = RECRUITMENT_CITY_GROUPS.flatMap((g) => g.cities.map((city) => g.uf + ":" + city));
    expect(new Set(ids).size).toBe(65);
    expect(ids).toContain("CE:Cascavel");
    expect(ids).toContain("MT:Rio Branco");
    expect(ids).toContain("TO:Cachoeirinha");
    expect(ids).not.toContain("TO:Cachoeirinhas");
  });

  it("encaminha cidades à busca filtrada e técnicos ao cadastro, sem números fictícios", () => {
    render(<RecruitmentCoverageCallout />);
    expect(screen.getByRole("heading", { name: /Procuramos técnicos em novas localidades/ })).toBeTruthy();
    expect(Array.from(document.querySelectorAll("a")).filter(link => /^Consultar .*\/..$/.test(link.textContent ?? ""))).toHaveLength(362);
    const link = screen.getByText("Consultar Cascavel/CE").closest("a")!;
    expect(link.getAttribute("href")).toContain("cidade=Cascavel");
    expect(link.getAttribute("href")).toContain("uf=CE");
    expect(screen.getByRole("link", { name: /Sou técnico: cadastrar meu perfil/ }).getAttribute("href")).toBe("/cadastro");
    expect(screen.queryByText(/300 demandas|clientes garantidos|técnicos disponíveis agora/i)).toBeNull();
  });
  it("lista os três estados do Sul, filtra sem acento e mantém a UF correta", () => {
    render(<RecruitmentCoverageCallout />);
    expect(screen.getByText("Paraná (PR) · 90 municípios")).toBeTruthy();
    expect(screen.getByText("Santa Catarina (SC) · 97 municípios")).toBeTruthy();
    expect(screen.getByText("Rio Grande do Sul (RS) · 110 municípios")).toBeTruthy();
    const input = screen.getByLabelText("Filtrar municípios de Santa Catarina");
    fireEvent.change(input, { target: { value: "picarras" } });
    expect(screen.getByText("1 município encontrado")).toBeTruthy();
    const link = screen.getByText("Consultar Balneário Piçarras/SC").closest("a");
    expect(link).not.toBeNull();
    const url = new URL(link!.href);
    expect(url.pathname).toBe("/tecnicos");
    expect(url.searchParams.get("cidade")).toBe("Balneário Piçarras");
    expect(url.searchParams.get("uf")).toBe("SC");
    expect(screen.queryByText("Consultar Joinville/SC")).toBeNull();
    expect(screen.getByText("Consultar Curitiba/PR")).toBeTruthy();
    fireEvent.change(input, { target: { value: "sem correspondencia" } });
    expect(screen.getByText(/Nenhum município corresponde ao filtro/)).toBeTruthy();
    fireEvent.change(input, { target: { value: "" } });
    expect(screen.getByText("Consultar Porto União/SC")).toBeTruthy();
    expect(screen.queryByText("Consultar Porto União/PR")).toBeNull();
    expect(screen.getByText(/Atualize sua cobertura e perfil profissional/).closest("a")?.getAttribute("href")).toBe("/area-tecnico");
  });
});
