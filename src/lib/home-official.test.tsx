import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { saveUiTextDraft } from "@/lib/unsent-ui-draft";
import { Route } from "@/routes/index";

const mocked = vi.hoisted(() => ({navigate:vi.fn(), triage:vi.fn(), help:vi.fn(), regional: null as import("@/lib/regional-suggestion").RegionalSuggestion | null}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (route: unknown) => route,
  useNavigate: () => mocked.navigate,
  Link: ({to, search: _search, params: _params, ...props}: AnchorHTMLAttributes<HTMLAnchorElement> & {to:string;search?:unknown;params?:unknown}) => <a href={to} {...props} />,
}));
vi.mock("@tanstack/react-start", () => ({useServerFn: () => mocked.triage}));
vi.mock("@/lib/problem-triage.functions", () => ({triageProblem: vi.fn()}));
vi.mock("@/lib/technical-expansion", async importActual => ({
  ...await importActual<typeof import("@/lib/technical-expansion")>(),
  expandedLocalTriage: () => null,
}));
vi.mock("@/hooks/use-active-categories", () => ({useActiveCategories: () => ({
  categories: [{slug:"computadores",label:"Informática",description:"Manutenção"}], loading:false, error:false,
})}));
vi.mock("@/hooks/use-active-services", () => ({useActiveServices: () => ({services:[],loading:false,error:false})}));
vi.mock("@/hooks/use-regional-suggestion", () => ({useRegionalSuggestion: () => ({area:mocked.regional, loading:false})}));
vi.mock("@/hooks/use-municipalities", () => ({normalizedCityText: (s:string) => s.normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().trim(), useMunicipalities: (uf: string) => ({
  cities: uf === "PR" ? [{id:4106902,name:"Curitiba",uf:"PR"}] : uf === "SC" ? [{id:4205407,name:"Florianópolis",uf:"SC"}] : [], loading:false,error:false,retry:vi.fn(),
})}));
vi.mock("@/lib/free-search-help", async importActual => ({
  ...await importActual<typeof import("@/lib/free-search-help")>(), openFreeHelp: mocked.help,
}));
vi.mock("@/components/manual-search-gps", () => ({ManualSearchGps: () => <button>Usar GPS</button>, AutomaticSearchGps: () => <button>Usar GPS</button>}));
vi.mock("@/hooks/use-national-municipalities", () => ({useNationalMunicipalities: () => ({items:[{id:4106902,name:"Curitiba",uf:"PR"},{id:4205407,name:"Florianópolis",uf:"SC"}],loading:false,error:false,retry:vi.fn()})}));
vi.mock("@/components/page-placeholder", () => ({PageShell: ({children}: {children:ReactNode}) => <main>{children}</main>}));
vi.mock("@/components/sponsored-public-slot", () => ({SponsoredPublicSlot: () => null}));
vi.mock("@/components/adsense-public-unit", () => ({AdSensePublicUnit: () => null}));
vi.mock("@/components/home-public-proof", () => ({HomePublicProof: () => null}));
vi.mock("@/components/home-regional-counts", () => ({HomeRegionalCounts: () => null}));

const Home = Route.options?.component ?? (Route as unknown as {component:React.ComponentType}).component;
afterEach(() => { cleanup(); sessionStorage.clear(); mocked.regional = null; vi.clearAllMocks(); vi.unstubAllGlobals(); });

describe("Home oficial — console de busca", () => {
  it("abre com descrição livre, mantém a busca direta e preserva o relato ao alternar abas", async () => {
    render(<Home />);
    expect(screen.getByRole("tab",{name:"Descrever problema"})).toHaveAttribute("aria-selected","true");
    const input = await screen.findByRole("textbox",{name:"Descrição do problema"});
    expect(input.tagName).toBe("TEXTAREA");
    fireEvent.change(input,{target:{value:"Meu notebook não liga desde ontem."}});
    fireEvent.mouseDown(screen.getByRole("tab",{name:"Buscar especialidade"}),{button:0,ctrlKey:false});
    expect(screen.getByRole("combobox",{name:"Serviço ou especialidade"})).toBeVisible();
    expect(screen.queryByRole("textbox",{name:"Descrição do problema"})).toBeNull();
    fireEvent.mouseDown(screen.getByRole("tab",{name:"Descrever problema"}),{button:0,ctrlKey:false});
    expect(screen.getByRole("textbox",{name:"Descrição do problema"})).toHaveValue("Meu notebook não liga desde ontem.");
    expect(mocked.triage).not.toHaveBeenCalled();
    expect(mocked.navigate).not.toHaveBeenCalled();
  });

  it("oferece exemplos editáveis sem iniciar atendimento nem sobrescrever o relato", async () => {
    render(<Home />);
    const input = await screen.findByRole("textbox", {name:"Descrição do problema"});
    const examples = screen.getByRole("group", {name:"Exemplos de problemas"});
    expect(examples).toBeVisible();
    fireEvent.click(screen.getByRole("button", {name:"Meu celular travou"}));
    expect(input).toHaveValue("Meu celular travou");
    expect(input).toHaveFocus();
    expect(screen.queryByRole("group", {name:"Exemplos de problemas"})).toBeNull();
    expect(mocked.triage).not.toHaveBeenCalled();
    expect(mocked.help).not.toHaveBeenCalled();
    fireEvent.change(input, {target:{value:"Meu celular travou depois de atualizar."}});
    expect(input).toHaveValue("Meu celular travou depois de atualizar.");
    fireEvent.change(input, {target:{value:""}});
    expect(screen.getByRole("group", {name:"Exemplos de problemas"})).toBeVisible();
  });

  it("prepara uma triagem geral pelo fallback local quando o servidor de interpretação falha", async () => {
    mocked.triage.mockRejectedValueOnce(new Error("API indisponível"));
    render(<Home />);
    fireEvent.change(await screen.findByRole("textbox", {name:"Descrição do problema"}), {target:{value:"Meu celular travou"}});
    fireEvent.click(screen.getByRole("button", {name:"Preparar atendimento"}));
    await waitFor(() => expect(mocked.help).toHaveBeenCalledTimes(1));
    expect(mocked.triage).toHaveBeenCalledTimes(1);
    expect(mocked.help).toHaveBeenCalledWith(expect.objectContaining({
      triagePrepared:true,
      service:"Outro serviço",
      initialProblem:"Meu celular travou",
      triageDossier:expect.objectContaining({
        equipment:"Celular / smartphone",
        symptoms:expect.arrayContaining(["Travamentos ou congelamentos"]),
      }),
    }));
  });

  it("prepara o dossiê e abre diretamente a triagem sem confirmar categoria", async () => {
    const description = "Meu celular travou e não abre os aplicativos";
    mocked.triage.mockResolvedValue({
      ok: true,
      category: "Todas",
      reason: "Não há uma especialidade ativa única para este relato.",
      city: "",
      region: "",
      keywords: ["celular", "travou"],
      dossier: {
        summary: "Celular com travamentos que impedem abrir aplicativos.",
        equipment: "Celular / smartphone",
        symptoms: ["Travamentos ou congelamentos"],
        urgency: "unknown",
        nextStep: "A equipe vai revisar o relato e confirmar a modalidade adequada antes de qualquer atendimento.",
      },
    });
    render(<Home />);
    fireEvent.change(await screen.findByRole("textbox", {name:"Descrição do problema"}), {target:{value:description}});
    fireEvent.click(screen.getByRole("button", {name:"Preparar atendimento"}));
    await waitFor(() => expect(mocked.help).toHaveBeenCalledTimes(1));
    expect(mocked.triage).toHaveBeenCalledWith({data:{description}});
    expect(mocked.help).toHaveBeenCalledWith(expect.objectContaining({
      mode:"managed",
      draftScope:"portal-home-sintoma",
      triagePrepared:true,
      service:"Outro serviço",
      initialProblem:description,
      triageDossier:expect.objectContaining({equipment:"Celular / smartphone"}),
    }));
    expect(screen.queryByText(/Serviço ou especialidade sugerida/)).toBeNull();
    expect(screen.queryByRole("button", {name:/Buscar técnicos com esses filtros/})).toBeNull();
    expect(screen.queryByRole("button", {name:/Solicitar ajuda com este problema/})).toBeNull();
  });

  it("detecta Curitiba automaticamente e muda cidade/UF numa única digitação", async () => {
    mocked.regional = {city:"Curitiba",uf:"PR",neighborhood:"",source:"ip"};
    render(<Home />);
    await waitFor(() => expect(screen.getByText("Curitiba/PR",{exact:true})).toBeVisible());
    expect(screen.queryByRole("combobox",{name:"Localidade"})).toBeNull();
    fireEvent.click(screen.getByRole("button",{name:"Alterar localização"}));
    fireEvent.change(screen.getByRole("combobox",{name:"Localidade"}),{target:{value:"Florianopolis"}});
    await waitFor(() => expect(screen.queryByRole("combobox",{name:"Localidade"})).toBeNull());
    expect(screen.getByText("Florianópolis/SC",{exact:true})).toBeVisible();
    expect(mocked.navigate).not.toHaveBeenCalled();
  });

  it("preenche bairro pelo CEP digitado no mesmo campo e não guarda o código postal", async () => {
    mocked.regional = {city:"Curitiba",uf:"PR",neighborhood:"",source:"ip"};
    const lookup = vi.fn().mockResolvedValue({ok:true,json:async()=>({cep:"88000-000",localidade:"Florianópolis",uf:"SC",ibge:"4205407",bairro:"Centro",logradouro:"Rua sintética",complemento:"Número 8"})});
    vi.stubGlobal("fetch", lookup);
    render(<Home />);
    await waitFor(() => expect(screen.getByText("Curitiba/PR",{exact:true})).toBeVisible());
    expect(lookup).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button",{name:"Alterar localização"}));
    fireEvent.change(screen.getByRole("combobox",{name:"Localidade"}),{target:{value:"88000-000"}});
    await waitFor(() => expect(screen.queryByRole("combobox",{name:"Localidade"})).toBeNull(),{timeout:3000});
    expect(screen.getByText("Florianópolis/SC",{exact:true})).toBeVisible();
    expect(screen.getByText(/· Centro/)).toBeVisible();
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(lookup.mock.calls[0]?.[0]).toBe("https://viacep.com.br/ws/88000000/json/");
    const shared = sessionStorage.getItem("eut-service-locality-v1") ?? "";
    expect(shared).toContain('"neighborhood":"Centro"');
    expect(JSON.stringify(sessionStorage)).not.toMatch(/88000-?000|Rua sintética|Número 8/);
    expect(mocked.navigate).not.toHaveBeenCalled();
  });

  it("mantém a localização corrigível e o FAQ contextual sem disparar pedidos", async () => {
    saveUiTextDraft("home",{city:"Curitiba",uf:"PR",source:"manual"});
    render(<Home />);
    await waitFor(() => expect(screen.getByText("Curitiba/PR",{exact:true})).toBeVisible());
    fireEvent.click(screen.getByRole("button",{name:"Alterar localização"}));
    expect(screen.queryByRole("combobox",{name:"Estado (UF)"})).toBeNull();
    expect(screen.getByRole("combobox",{name:"Localidade"})).toHaveValue("Curitiba/PR");
    fireEvent.click(screen.getByRole("button",{name:"Perguntas frequentes"}));
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(screen.getByText("O que é o Encontre um Técnico?")).toBeVisible();
    fireEvent.keyDown(screen.getByRole("dialog"),{key:"Escape"});
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(screen.getByRole("button",{name:"Pedir orientação"}));
    expect(mocked.help).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({mode:"managed",draftScope:"portal-home-geral"}));
    expect(mocked.triage).not.toHaveBeenCalled();
    expect(mocked.navigate).not.toHaveBeenCalled();
  });
});
