import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TechnicianPanelNavigation } from "./technician-panel-navigation";
import { ClientPanelNavigation } from "./client-panel-navigation";
import {
  CLIENT_PANEL_TABS,
  clientTabFromHash,
  clientTabHref,
  initialClientTab,
} from "@/lib/client-panel-navigation";
import { readFileSync } from "node:fs";

afterEach(cleanup);

describe("navegação das áreas oficiais e isolamento das LPs", () => {
  it("mantém todos os destinos do prestador e apresenta o menu compacto", () => {
    const change = vi.fn();
    render(<TechnicianPanelNavigation active="inicio" onChange={change} legacy={false} />);
    const nav = screen.getByRole("navigation", { name: "Navegação do painel do técnico" });
    for (const name of [/Visão geral/, /Solicitações/, /Indicações/]) {
      expect(within(nav).getAllByRole("link", { name }).length).toBe(2);
    }
    const more = within(nav).getByRole("button", { name: "Mais áreas" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(more);
    expect(more).toHaveAttribute("aria-expanded", "true");
    const profile = within(nav).getAllByRole("link", { name: /Meu perfil/ })[0]!;
    expect(profile).toHaveAttribute("href", "#eut-tecnico-perfil");
    fireEvent.click(profile);
    expect(change).toHaveBeenCalledWith("perfil");
    expect(more).toHaveAttribute("aria-expanded", "false");
  });

  it("identifica a área atual mesmo quando um destino secundário está recolhido", () => {
    render(<TechnicianPanelNavigation active="configuracoes" onChange={vi.fn()} legacy={false} />);
    expect(screen.getByRole("button", { name: /Outras áreas · Minha segurança/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Minha segurança/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("preserva a antiga navegação da LP2 e não introduz menu novo", () => {
    render(<TechnicianPanelNavigation active="perfil" onChange={vi.fn()} legacy />);
    expect(screen.getAllByRole("link")).toHaveLength(9);
    expect(screen.queryByRole("button", { name: "Mais áreas" })).toBeNull();
    expect(screen.getByRole("link", { name: "Meu perfil" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("abre os quatro destinos do cliente e mantém deep links e intenção de pedido", () => {
    const change = vi.fn();
    render(<ClientPanelNavigation active="novo" onChange={change} />);
    for (const tab of CLIENT_PANEL_TABS) {
      expect(clientTabFromHash(clientTabHref(tab.key))).toBe(tab.key);
      expect(screen.getAllByRole("link", { name: new RegExp(tab.label) }).length).toBeGreaterThan(
        0,
      );
    }
    expect(clientTabFromHash("#access_token=secret")).toBeNull();
    expect(initialClientTab("", true)).toBe("novo");
    expect(initialClientTab("#eut-cliente-pedidos", true)).toBe("pedidos");
    expect(initialClientTab("", false)).toBe("inicio");
    fireEvent.click(screen.getAllByRole("link", { name: /Meus pedidos/ })[0]!);
    expect(change).toHaveBeenCalledWith("pedidos");
  });

  it("preserva a sessão, o rascunho e os fluxos privados ao separar as telas", () => {
    const source = readFileSync("src/routes/area-cliente.tsx", "utf8");
    expect(source).toContain("!lp2 && <ClientPanelNavigation");
    expect(source).toContain('lp2 || clientPanelTab === "novo"');
    expect(source).toContain('lp2 || clientPanelTab === "pedidos"');
    expect(source).toContain('lp2 || clientPanelTab === "conta"');
    const accountStart = source.indexOf('lp2 || clientPanelTab === "conta"');
    const requestsStart = source.indexOf('lp2 || clientPanelTab === "pedidos"', accountStart);
    const account = source.slice(accountStart, requestsStart);
    expect(account).toContain('!lp2 && CLIENT_LINK_PROOFS_ENABLED && roles.length === 1 && !!user.email_confirmed_at && !user.is_anonymous && <ClientLinkProofAccept key={user.id} />');
    expect(source).toContain("revealRequestIfNoExplicitTab()");
    expect(source).toContain("draftRestoredOwnerId !== user.id");
    expect(source).toContain('trackDiscoveryEvent("request_created"');
    expect(source).toContain('window.location.hash = clientTabHref("pedidos")');
    expect(source).toContain("persistClientRequest(");
    expect(source).toContain("ownedRequestForAction(ownRows, owner, id");
  });
});
