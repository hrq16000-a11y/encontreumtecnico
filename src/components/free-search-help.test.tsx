import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { FreeSearchHelp } from "./free-search-help";
import { openFreeHelp } from "@/lib/free-search-help";
const routeState = vi.hoisted(() => ({ pathname: "/tecnicos", matches: [] as { routeId: string; pathname: string; status: string; loaderData?: unknown }[] }));
vi.mock("@tanstack/react-router", () => ({
  useRouterState: ({ select }: { select: (state: { location: { pathname: string }; matches: typeof routeState.matches }) => unknown }) =>
    select({ location: { pathname: routeState.pathname }, matches: routeState.matches }),
}));

vi.mock("./assistance-funnel", () => ({
  AssistanceFunnel: ({ context }: { context: { city?: string; service?: string; categorySlug?: string } }) =>
    <div><div data-testid="guided-funnel">Etapa 1 de 3 · {context.city ?? ""} · {context.service ?? ""} · {context.categorySlug ?? ""}</div><textarea aria-label="Rascunho de teste" /></div>,
}));
afterEach(() => { cleanup(); document.body.style.overflow = ""; routeState.pathname = "/tecnicos"; routeState.matches = []; });

describe("Funil flutuante de atendimento", () => {
  it("não cobre ações administrativas e mantém o funil acessível a eventos internos", async () => {
    routeState.pathname = "/admin/tecnicos";
    render(<FreeSearchHelp />);
    expect(screen.queryByRole("button", { name: /preciso de ajuda/i })).toBeNull();
    act(() => openFreeHelp({ city: "Curitiba" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect((await screen.findByTestId("guided-funnel")).textContent).toContain("Curitiba");
  });
  it("permite CTA exclusivo da LP4 sem duplicar botão flutuante", async () => {
    routeState.pathname = "/lp4";
    render(<FreeSearchHelp showTrigger={false} />);
    expect(screen.queryByRole("button", { name: /preciso de ajuda/i })).toBeNull();
    act(() => openFreeHelp({ draftScope: "portal-lp4-geral", city: "Curitiba", placement: "lp4-hero" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect((await screen.findByTestId("guided-funnel")).textContent).toContain("Curitiba");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("não abre de forma intrusiva e permanece acessível em qualquer página", async () => {
    render(<FreeSearchHelp />);
    expect(screen.queryByRole("dialog")).toBeNull();
    const trigger = screen.getByRole("button", { name: /preciso de ajuda/i });
    expect(trigger.className).toContain("bottom-[calc(5.5rem+env(safe-area-inset-bottom))]");
    expect(trigger.className).toContain("hidden md:inline-flex");
    fireEvent.click(trigger);
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect((await screen.findByTestId("guided-funnel")).textContent).toContain("Etapa 1 de 3");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("contém Tab e Shift+Tab no diálogo, sem perder rascunho, Escape ou foco de retorno", async () => {
    render(<><button type="button">Fora do diálogo</button><FreeSearchHelp /></>);
    const outside = screen.getByRole("button", { name: "Fora do diálogo" });
    const trigger = screen.getByRole("button", { name: /preciso de ajuda/i });
    fireEvent.click(trigger);
    const close = screen.getByRole("button", { name: "Fechar atendimento" });
    const draft = await screen.findByRole("textbox", { name: /rascunho de teste/i });
    expect(document.activeElement).toBe(close);

    const pressTab = (shiftKey = false) => {
      const event = new KeyboardEvent("keydown", { key: "Tab", shiftKey, bubbles: true, cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    fireEvent.change(draft, { target: { value: "Texto preservado durante a navegação" } });
    close.focus();
    expect(pressTab(true)).toBe(true);
    expect(document.activeElement).toBe(draft);
    expect(pressTab(false)).toBe(true);
    expect(document.activeElement).toBe(close);
    expect(pressTab(false)).toBe(false); // Internal forward navigation remains native.

    expect(outside.closest("[inert]")).toBeTruthy();
    expect(trigger.closest("[inert]")).toBeTruthy();
    outside.focus();
    expect(document.activeElement).toBe(close);
    expect(pressTab(false)).toBe(false);
    expect(pressTab(true)).toBe(true);
    expect(document.activeElement).toBe(draft);
    expect((draft as HTMLTextAreaElement).value).toBe("Texto preservado durante a navegação");

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(outside.closest("[inert]")).toBeNull();
  });

  it.each(["/area-tecnico", "/lp2/meu-perfil"])("não sobrepõe o rodapé sticky do Wizard em 390px (%s), sem desativar o atendimento", async (pathname) => {
    routeState.pathname = pathname;
    const previousWidth = window.innerWidth;
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
    try {
      render(<FreeSearchHelp />);
      const trigger = screen.getByRole("button", { name: /preciso de ajuda/i });
      // CSS hidden below md (768px); the desktop CTA remains available.
      expect(trigger.className).toContain("hidden md:inline-flex");
      expect(trigger.className).toContain("bottom-[calc(5.5rem+env(safe-area-inset-bottom))]");
      act(() => openFreeHelp({ city: "Curitiba" }));
      expect(screen.getByRole("dialog")).toBeTruthy();
      expect((await screen.findByTestId("guided-funnel")).textContent).toContain("Curitiba");
    } finally {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: previousWidth });
    }
  });
  it("mantém o botão flutuante mobile quando a barra de atalhos não existe", () => {
    routeState.pathname = "/tecnicos/jefferson-santana-tubarao-sc";
    render(<FreeSearchHelp />);
    expect(screen.getByRole("button", { name: /preciso de ajuda/i }).className).toContain("inline-flex");
    expect(screen.getByRole("button", { name: /preciso de ajuda/i }).className).not.toContain("hidden md:inline-flex");
  });
  it("devolve o foco ao atalho Ajuda após fechar o atendimento", () => {
    render(<><button type="button">Ajuda</button><FreeSearchHelp /></>);
    const mobileHelp = screen.getByRole("button", { name: "Ajuda" });
    mobileHelp.focus();
    act(() => openFreeHelp({}));
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Fechar atendimento" }));
    expect(document.activeElement).toBe(mobileHelp);
  });
  it("devolve foco ao CTA contextual que abriu o atendimento após Escape", () => {
    render(<><button type="button" onClick={() => openFreeHelp({ city: "Curitiba" })}>Ajuda contextual</button><FreeSearchHelp /></>);
    const opener = screen.getByRole("button", { name: "Ajuda contextual" });
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Fechar atendimento" }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("usa o botão flutuante quando o CTA contextual é removido", () => {
    routeState.pathname = "/tecnicos/tecnico-exemplo";
    const contextual = <button type="button" onClick={() => openFreeHelp({ city: "Curitiba" })}>Ajuda contextual removível</button>;
    const { rerender } = render(<><div>{contextual}</div><FreeSearchHelp /></>);
    const opener = screen.getByRole("button", { name: "Ajuda contextual removível" });
    const fallback = screen.getByRole("button", { name: /preciso de ajuda/i });
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole("dialog")).toBeTruthy();
    rerender(<><div /><FreeSearchHelp /></>);
    expect(opener.isConnected).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Fechar atendimento" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(fallback);
  });

  it("recebe contexto regional do fluxo sem resultados", async () => {
    render(<FreeSearchHelp />);
    act(() => openFreeHelp({ city: "Curitiba", uf: "PR", service: "redes" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect((await screen.findByTestId("guided-funnel")).textContent).toContain("Curitiba");
    expect((await screen.findByTestId("guided-funnel")).textContent).toContain("redes");
  });
  it("abre o funil preservando o profissional selecionado", async () => {
    render(<FreeSearchHelp />);
    act(() => openFreeHelp({ mode: "direct", technicianId: "b190db33-86e1-4cf4-b916-a1f4eac56720", technicianName: "Técnico selecionado", city: "Curitiba" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect((await screen.findByTestId("guided-funnel"))).toBeTruthy();
  });
  it("não descarrega o wizard nem apaga texto digitado ao mudar o foco da aba", async () => {
    render(<FreeSearchHelp />);
    fireEvent.click(screen.getByRole("button", { name: /preciso de ajuda/i }));
    const input = await screen.findByRole("textbox", { name: /rascunho de teste/i });
    fireEvent.change(input, { target: { value: "Problema descrito, não perder" } });
    fireEvent.blur(window);
    fireEvent.focus(window);
    document.dispatchEvent(new Event("visibilitychange"));
    expect((input as HTMLTextAreaElement).value).toBe("Problema descrito, não perder");
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
});

describe("H3: entrada contextual e preservação das LPs", () => {
  it("leva a região da pesquisa para o CTA flutuante", async () => {
    const original = window.location.href;
    try {
      window.history.replaceState(null, "", "/tecnicos?cidade=Curitiba&uf=PR");
      render(<FreeSearchHelp />);
      fireEvent.click(screen.getByRole("button", {name:/preciso de ajuda/i}));
      expect((await screen.findByTestId("guided-funnel")).textContent).toContain("Curitiba");
      expect(screen.getByRole("heading", {name:"Solicitar atendimento"})).toBeTruthy();
    } finally { window.history.replaceState(null, "", original); }
  });
  it.each(["/lp2","/lp3","/lp4"])("aplica o modal compacto em %s sem alterar o contexto LP", async pathname => {
    routeState.pathname = pathname;
    render(<FreeSearchHelp />);
    act(() => openFreeHelp({city:"Curitiba"}));
    expect(screen.getByRole("heading", {name:"Solicitar atendimento"})).toBeTruthy();
    expect(screen.getByRole("dialog").parentElement?.classList.contains("eut-assistance-viewport")).toBe(false);
    expect(await screen.findByTestId("guided-funnel")).toBeTruthy();
  });
});

describe("H5D: contexto da rota no funil compartilhado", () => {
  it("abre CTA de município e botão flutuante de categoria com seus dados carregados", async () => {
    routeState.pathname = "/cidades/pr/curitiba";
    routeState.matches = [{routeId:"/cidades/$uf/$cidade",pathname:routeState.pathname,status:"success",loaderData:{city:{name:"Curitiba",uf:"PR",slug:"curitiba"}}}];
    const { rerender } = render(<FreeSearchHelp />);
    act(() => openFreeHelp({mode:"managed"}));
    expect((await screen.findByTestId("guided-funnel")).textContent).toContain("Curitiba");
    fireEvent.click(screen.getByRole("button",{name:"Fechar atendimento"}));
    routeState.pathname = "/categorias/redes";
    routeState.matches = [{routeId:"/categorias/$categoria",pathname:routeState.pathname,status:"success",loaderData:{category:{slug:"redes"}}}];
    rerender(<FreeSearchHelp />);
    fireEvent.click(screen.getByRole("button",{name:/preciso de ajuda/i}));
    expect((await screen.findByTestId("guided-funnel")).textContent).toContain("redes");
    expect(screen.getByTestId("guided-funnel").textContent).not.toContain("Curitiba");
  });
});


it("habilita a área útil somente no funil oficial, sem duplicar o wizard", async () => {
  render(<FreeSearchHelp />);
  act(() => openFreeHelp({city:"Curitiba",mode:"managed"}));
  const dialog = screen.getByRole("dialog");
  expect(dialog.parentElement?.classList.contains("eut-assistance-viewport")).toBe(true);
  expect(await screen.findByTestId("guided-funnel")).toBeTruthy();
  expect(screen.getAllByRole("dialog")).toHaveLength(1);
});
