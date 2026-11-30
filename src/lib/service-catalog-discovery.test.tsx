import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import type { ReactNode } from "react";
import { ServiceCatalogDiscovery } from "../routes/servicos";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => () => ({}),
  Outlet: () => null,
  useRouterState: () => false,
  Link: ({ to, search, params, children, ...props }: { to: string; search?: Record<string, string>; params?: { categoria: string }; children: ReactNode }) =>
    <a href={to.replace("$categoria", params?.categoria ?? "") + (search ? "?" + new URLSearchParams(search) : "")} {...props}>{children}</a>,
}));
vi.mock("../components/page-placeholder", () => ({ PageShell: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/components/sponsored-public-slot", () => ({ SponsoredPublicSlot: () => null }));
vi.mock("@/lib/public-service-catalog.functions", () => ({ getPublicServiceCategories: vi.fn() }));

afterEach(cleanup);
const categories = [
  { slug: "computadores", label: "Computadores e notebooks", description: "Diagnóstico" },
  { slug: "redes", label: "Redes e conectividade", description: "Conectividade" },
  { slug: "eletrica", label: "Elétrica", description: "Instalações" },
];
const services = [
  { slug: "manutencao-notebook", label: "Manutenção de notebooks", category_slug: "computadores", description: "" },
  { slug: "montagem-pc", label: "Montagem de computadores", category_slug: "computadores", description: "" },
  { slug: "configuracao-wifi", label: "Configuração de Wi-Fi", category_slug: "redes", description: "" },
  { slug: "reparos-eletricos", label: "Reparos elétricos", category_slug: "eletrica", description: "" },
  { slug: "nao-ativo", label: "Serviço fora do catálogo", category_slug: "fora-do-catalogo", description: "" },
];
const catalog = (servicesUnavailable = false) => <ServiceCatalogDiscovery categories={categories} services={services} servicesUnavailable={servicesUnavailable} />;

describe("Descoberta local do catálogo oficial de serviços", () => {
  it("SSR inicial conserva categorias, serviços ativos e links editoriais, sem órfãos", () => {
    const html = renderToString(catalog());
    const text = new DOMParser().parseFromString(html, "text/html").body.textContent;
    expect(text).toContain("3 especialidades");
    expect(text).toContain("4 serviços específicos");
    expect(html).toContain("/servicos/computadores");
    expect(html).toContain("especialidade=eletrica");
    expect(html).toContain("servico=manutencao-notebook");
    expect(html).not.toContain("nao-ativo");
  });
  it("combina termos sem acento e mantém o slug específico, sem exibir serviço irmão", () => {
    render(catalog());
    const field = screen.getByRole("searchbox", { name: "Encontre uma especialidade ou serviço" });
    fireEvent.change(field, { target: { value: "MANUTENCAO notebook" } });
    expect(screen.getByRole("status").textContent).toContain("1 especialidade");
    expect(screen.getByRole("status").textContent).toContain("1 serviço específico");
    const link = screen.getByRole("link", { name: "Manutenção de notebooks" });
    const url = new URL(link.getAttribute("href")!, "https://example.invalid");
    expect(url.searchParams.get("especialidade")).toBe("computadores");
    expect(url.searchParams.get("servico")).toBe("manutencao-notebook");
    expect(screen.queryByRole("link", { name: "Montagem de computadores" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Elétrica" })).toBeNull();
    fireEvent.change(field, { target: { value: "eletrica" } });
    expect(screen.getByRole("heading", { name: "Elétrica" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Reparos elétricos" })).toBeTruthy();
    fireEvent.change(field, { target: { value: "redes wi-fi" } });
    expect(screen.getByRole("link", { name: "Configuração de Wi-Fi" })).toBeTruthy();
  });
  it("restaura o índice e devolve foco, mantendo a busca geral explícita", () => {
    render(catalog());
    const field = screen.getByRole("searchbox");
    fireEvent.change(field, { target: { value: "servico fora do catalogo" } });
    expect(screen.getByText("Nenhuma especialidade ou serviço corresponde ao filtro.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Abrir busca geral de técnicos" }).getAttribute("href")).toBe("/tecnicos");
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtro" }));
    expect(document.activeElement).toBe(field);
    expect((field as HTMLInputElement).value).toBe("");
    expect(within(screen.getByRole("list", { name: "Especialidades do catálogo" })).getAllByRole("heading", { level: 2 })).toHaveLength(3);
  });
  it("não interpreta indisponibilidade de serviços específicos como ausência de oferta", () => {
    render(catalog(true));
    expect(screen.getByRole("status").textContent).not.toContain("0 serviços específicos");
    expect(screen.queryByRole("link", { name: "Manutenção de notebooks" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Computadores e notebooks" })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("Não indica disponibilidade de profissionais");
  });
  it("não apresenta busca sobre catálogo sem categorias", () => {
    render(<ServiceCatalogDiscovery categories={[]} services={services} servicesUnavailable={false} />);
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
