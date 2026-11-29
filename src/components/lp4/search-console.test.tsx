import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRef, type AnchorHTMLAttributes } from "react";
import { saveUiTextDraft, readUiTextDraft } from "@/lib/unsent-ui-draft";
import { useActiveCategories } from "@/hooks/use-active-categories";
import { useActiveServices } from "@/hooks/use-active-services";
import type { Lp4Intent } from "./discovery";
import { Lp4SearchConsole, type Lp4ConsoleHelp } from "./search-console";
import type { RegionalPreviewRequest } from "./regional-preview";
import { getEnrichedServiceCategory } from "@/lib/service-catalog";

const fixture = vi.hoisted(() => ({ navigate: vi.fn(), help: vi.fn(), retry: vi.fn(), cityError: false, catalogError: false }));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => fixture.navigate,
  Link: ({to, search: _search, params, ...props}: AnchorHTMLAttributes<HTMLAnchorElement> & {to: string; search?: unknown; params?: {categoria: string}}) => <a href={params ? to.replace("$categoria", params.categoria) : to} {...props} />,
}));
vi.mock("@/hooks/use-active-categories", () => ({ useActiveCategories: () => ({
  categories: fixture.catalogError ? [] : [{slug:"computadores", label:"Computadores e notebooks", description:"informática"},{slug:"redes",label:"Redes e conectividade",description:"conexão"}], loading:false, error: fixture.catalogError,
}) }));
vi.mock("@/hooks/use-active-services", () => ({ useActiveServices: () => ({
  services: [{slug:"reparo-notebook", category_slug:"computadores", label:"Reparo de notebook"}], loading:false, error:false,
}) }));
vi.mock("@/hooks/use-municipalities", () => ({ useMunicipalities: (uf: string) => ({
  cities: !uf || fixture.cityError ? [] : uf === "PR" ? [
    {id:4125506, name:"São José dos Pinhais", uf},
    {id:4106902, name:"Curitiba", uf},
    ...Array.from({length:110}, (_, i) => ({id:i+1, name:`Município ${i}`, uf})),
  ] : [{id:3550308,name:"São Paulo",uf}],
  loading:false, error:fixture.cityError, retry:fixture.retry,
}) }));
vi.mock("@/lib/free-search-help", () => ({ openFreeHelp: fixture.help }));

afterEach(() => { cleanup(); sessionStorage.clear(); vi.clearAllMocks(); fixture.cityError = false; fixture.catalogError = false; });
function Console({intent, onPreview, onPreviewReset, helpRef}: {intent?: Lp4Intent | null; onPreview?: (request: RegionalPreviewRequest)=>void; onPreviewReset?: ()=>void; helpRef?: React.Ref<Lp4ConsoleHelp>} = {}) {
  return <Lp4SearchConsole {...(helpRef && {helpRef})} catalog={useActiveCategories()} serviceCatalog={useActiveServices()} intent={intent ?? null} {...(onPreview && {onPreview})} {...(onPreviewReset && {onPreviewReset})} />;
}
function select(label: string, text: string) {
  const input = screen.getByRole("combobox", {name:label});
  fireEvent.change(input, {target:{value:text}});
  fireEvent.keyDown(input,{key:"ArrowDown"});
  fireEvent.keyDown(input,{key:"Enter"});
  fireEvent.blur(input);
}
function local() { select("Estado (UF)", "Parana"); select("Município", "SAO JOSE DOS PINHAIS"); }
function submit() { fireEvent.click(screen.getByRole("button",{name:"Encontrar agora"})); }

describe("LP4 real discovery console", () => {
  it("presents only the existing category guide and budget explanation after a known symptom; editing invalidates them", () => {
    render(<Console />);
    fireEvent.click(screen.getByRole("tab",{name:"Descrever sintoma"}));
    const input = screen.getByRole("textbox",{name:"O que está acontecendo?"});
    fireEvent.change(input,{target:{value:"Notebook não liga"}});
    expect(screen.queryByRole("link",{name:/Guia da especialidade/})).toBeNull();
    fireEvent.click(screen.getByRole("button",{name:"Analisar sintoma"}));
    const link=screen.getByRole("link",{name:/Guia da especialidade/});
    expect(link).toHaveTextContent(getEnrichedServiceCategory("computadores")!.guide.title);
    expect(link).toHaveAttribute("href","/servicos/computadores");
    expect(link).toHaveAttribute("target","_blank");
    expect(link).toHaveAttribute("rel","noopener noreferrer");
    expect(screen.getByRole("link",{name:"Entender os custos do atendimento"})).toHaveAttribute("href","#lp4-custos");
    expect(fixture.help).not.toHaveBeenCalled();
    fireEvent.change(input,{target:{value:"Wi-fi não conecta"}});
    expect(screen.queryByRole("link",{name:/Guia da especialidade/})).toBeNull();
    expect(screen.queryByRole("link",{name:/Entender os custos do atendimento/})).toBeNull();
  });
  it("requests the preview only on explicit action with confirmed canonical filters; edits clear the previous result", () => {
    const onPreview = vi.fn(), onPreviewReset = vi.fn();
    render(<Console onPreview={onPreview} onPreviewReset={onPreviewReset}/>);
    const preview = screen.getByRole("button",{name:"Ver prévia regional"});
    fireEvent.click(preview);
    expect(onPreview).not.toHaveBeenCalled();
    local(); select("Serviço ou especialidade","Reparo de notebook");
    fireEvent.change(screen.getByLabelText("Modalidade de atendimento (opcional)"),{target:{value:"pickup_delivery"}});
    expect(onPreview).not.toHaveBeenCalled();
    fireEvent.click(preview);
    expect(onPreview).toHaveBeenCalledExactlyOnceWith({filters:{especialidade:"computadores",servico:"reparo-notebook",cidade:"São José dos Pinhais",uf:"PR",bairro:"",regiao:"",prioridade:"regiao",pagina:1,modalidade:"pickup_delivery"},serviceLabel:"Reparo de notebook"});
    expect(fixture.navigate).not.toHaveBeenCalled();
    onPreviewReset.mockClear();
    select("Estado (UF)","Sao Paulo");
    expect(onPreviewReset).toHaveBeenCalled();
    fireEvent.click(preview);
    expect(onPreview).toHaveBeenCalledTimes(1);
  });
  it("confirms active service and IBGE municipality by keyboard and passes only canonical filters", () => {
    render(<Console />);
    select("Serviço ou especialidade", "reparo de notebook");
    local();
    expect(screen.getByText("São José dos Pinhais/PR",{exact:true})).toBeInTheDocument();
    submit();
    expect(fixture.navigate).toHaveBeenCalledExactlyOnceWith({to:"/tecnicos",search:{
      especialidade:"computadores",servico:"reparo-notebook",cidade:"São José dos Pinhais",uf:"PR",bairro:"",regiao:"",prioridade:"regiao",pagina:1,
    }});
  });
  it("never substitutes arbitrary text or starts a nationwide search implicitly", () => {
    render(<Console />);
    local();
    fireEvent.change(screen.getByRole("combobox",{name:"Serviço ou especialidade"}), {target:{value:"notebook desconhecido"}});
    submit();
    expect(fixture.navigate).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Confirme um serviço");
    select("Serviço ou especialidade","Todas as especialidades");
    fireEvent.change(screen.getByRole("combobox",{name:"Município"}),{target:{value:"cidade falsa"}});
    submit();
    expect(fixture.navigate).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Confirme o estado");
  });
  it("invalidates the old municipality when UF changes", () => {
    render(<Console />);
    select("Serviço ou especialidade","Todas as especialidades"); local();
    select("Estado (UF)","Sao Paulo");
    submit();
    expect(fixture.navigate).not.toHaveBeenCalled();
    select("Município","Sao Paulo"); submit();
    expect(fixture.navigate).toHaveBeenCalledWith({to:"/tecnicos",search:expect.objectContaining({especialidade:"Todas",cidade:"São Paulo",uf:"SP"})});
  });
  it("has a deliberate national fallback and retry after catalogue failure", () => {
    fixture.cityError = true; fixture.catalogError = true;
    render(<Console />); select("Estado (UF)","PR");
    expect(screen.getByText(/Parte do catálogo está indisponível/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"Tentar novamente"}));
    expect(fixture.retry).toHaveBeenCalledOnce();
    expect(screen.getByRole("link",{name:"Diretório nacional"})).toHaveAttribute("href","/tecnicos");
    submit(); expect(fixture.navigate).not.toHaveBeenCalled();
  });
  it("passes symptom and confirmed locality to the existing contextual modal, without navigating or storing text in search draft", () => {
    render(<Console />);
    local();
    const quick = screen.getByRole("tab",{name:"Busca rápida"});
    quick.focus(); fireEvent.keyDown(quick,{key:"ArrowRight"});
    const symptom = screen.getByRole("tab",{name:"Descrever sintoma"});
    expect(symptom).toHaveFocus(); expect(symptom).toHaveAttribute("aria-selected","true");
    const problem = screen.getByRole("textbox",{name:"O que está acontecendo?"});
    fireEvent.change(problem,{target:{value:"Notebook não liga"}});
    fireEvent.click(quick); fireEvent.click(symptom);
    expect(screen.getByRole("textbox",{name:"O que está acontecendo?"})).toHaveValue("Notebook não liga");
    fireEvent.click(screen.getByRole("button",{name:"Continuar com atendimento"}));
    expect(fixture.help).toHaveBeenCalledExactlyOnceWith({city:"São José dos Pinhais",uf:"PR",initialProblem:"Notebook não liga",draftScope:"portal-lp4-sintoma",placement:"lp4-console-sintoma"});
    expect(fixture.navigate).not.toHaveBeenCalled();
    expect(JSON.stringify(readUiTextDraft("lp4-search"))).not.toContain("Notebook não liga");
  });
  it("restores only its own canonical search and revalidates it against the active catalogue", () => {
    saveUiTextDraft("home",{specialty:"home-other",uf:"SP"});
    saveUiTextDraft("lp4-search",{specialty:"service:reparo-notebook",uf:"PR",municipality:"4125506"});
    const {unmount} = render(<Console />);
    expect(screen.getByRole("combobox",{name:"Serviço ou especialidade"})).toHaveValue("Reparo de notebook");
    expect(screen.getByRole("combobox",{name:"Município"})).toHaveValue("São José dos Pinhais");
    unmount();
    fixture.catalogError = true; render(<Console />); submit();
    expect(fixture.navigate).not.toHaveBeenCalled();
    expect(readUiTextDraft("home")).toEqual({specialty:"home-other",uf:"SP"});
  });
  it("applies explicit specialty and modality cards, preserving the municipality and canonical filter", () => {
    const {rerender} = render(<Console />);
    local();
    fireEvent.change(screen.getByRole("combobox",{name:"Serviço ou especialidade"}),{target:{value:"rascunho"}});
    rerender(<Console intent={{kind:"category",category:"computadores"}} />);
    expect(screen.getByRole("combobox",{name:"Serviço ou especialidade"})).toHaveValue("Computadores e notebooks");
    expect(screen.getByRole("tab",{name:"Busca rápida"})).toHaveFocus();
    rerender(<Console intent={{kind:"modality",modality:"pickup_delivery"}} />);
    expect(screen.getByLabelText("Modalidade de atendimento (opcional)")).toHaveValue("pickup_delivery");
    expect(screen.getByRole("combobox",{name:"Município"})).toHaveValue("São José dos Pinhais");
    submit();
    expect(fixture.navigate).toHaveBeenLastCalledWith({to:"/tecnicos",search:expect.objectContaining({especialidade:"computadores",cidade:"São José dos Pinhais",uf:"PR",modalidade:"pickup_delivery"})});
    fireEvent.change(screen.getByLabelText("Modalidade de atendimento (opcional)"),{target:{value:""}});
    submit();
    expect(fixture.navigate.mock.lastCall?.[0].search).not.toHaveProperty("modalidade");
  });
  it("prefills only editorial examples, replaces unedited examples and protects user-authored descriptions", () => {
    const {rerender} = render(<Console />); local();
    rerender(<Console intent={{kind:"symptom",category:"computadores",problem:"Meu notebook não liga."}} />);
    const problem = screen.getByRole("textbox",{name:"O que está acontecendo?"});
    expect(problem).toHaveValue("Meu notebook não liga.");
    expect(screen.getByRole("tab",{name:"Descrever sintoma"})).toHaveFocus();
    expect(fixture.help).not.toHaveBeenCalled();
    rerender(<Console intent={{kind:"symptom",category:"redes",problem:"Meu Wi-Fi caiu."}} />);
    expect(problem).toHaveValue("Meu Wi-Fi caiu.");
    fireEvent.click(screen.getByRole("button",{name:"Continuar com atendimento"}));
    expect(fixture.help).toHaveBeenLastCalledWith(expect.objectContaining({service:"Redes e conectividade",city:"São José dos Pinhais",initialProblem:"Meu Wi-Fi caiu."}));
    fireEvent.change(problem,{target:{value:"Minha descrição própria"}});
    rerender(<Console intent={{kind:"symptom",category:"computadores",problem:"Meu notebook não liga."}} />);
    expect(problem).toHaveValue("Minha descrição própria");
    fireEvent.click(screen.getByRole("button",{name:"Continuar com atendimento"}));
    expect(fixture.help.mock.lastCall?.[0]).not.toHaveProperty("service");
    expect(fixture.help.mock.lastCall?.[0]).toMatchObject({city:"São José dos Pinhais",initialProblem:"Minha descrição própria"});
    expect(fixture.navigate).not.toHaveBeenCalled();
  });
  it("restores only a recognized modality in its isolated draft", () => {
    saveUiTextDraft("lp4-search",{specialty:"computadores",uf:"PR",municipality:"4125506",modality:"remote"});
    const {unmount} = render(<Console />);
    expect(screen.getByLabelText("Modalidade de atendimento (opcional)")).toHaveValue("remote");
    unmount();
    saveUiTextDraft("lp4-search",{specialty:"computadores",uf:"PR",municipality:"4125506",modality:"invalid"});
    render(<Console />);
    expect(screen.getByLabelText("Modalidade de atendimento (opcional)")).toHaveValue("");
    submit(); expect(fixture.navigate.mock.lastCall?.[0].search).not.toHaveProperty("modalidade");
  });

  it("analyzes only on click without locality, then applies a category with explicit consent and preserves confirmed filters", () => {
    render(<Console />);
    fireEvent.change(screen.getByLabelText("Modalidade de atendimento (opcional)"), {target:{value:"bench"}});
    fireEvent.click(screen.getByRole("tab", {name:"Descrever sintoma"}));
    fireEvent.change(screen.getByLabelText("O que está acontecendo?"), {target:{value:"Notebook não liga, moro em Curitiba."}});
    expect(screen.queryByText(/Orientação inicial/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", {name:"Analisar sintoma"}));
    expect(screen.getByText("Computadores e notebooks", {exact:true})).toBeInTheDocument();
    expect(screen.getByText(/Não é diagnóstico/)).toBeInTheDocument();
    expect(fixture.help).not.toHaveBeenCalled();
    expect(fixture.navigate).not.toHaveBeenCalled();
    expect(readUiTextDraft("lp4-search")).not.toMatchObject({specialty:"computadores", municipality:"4106902"});
    expect(JSON.stringify(readUiTextDraft("lp4-search"))).not.toContain("Notebook não liga");
    local();
    fireEvent.click(screen.getByRole("button", {name:"Usar categoria na busca"}));
    expect(screen.getByRole("tab", {name:"Busca rápida"})).toHaveFocus();
    expect(screen.getByRole("combobox", {name:"Serviço ou especialidade"})).toHaveValue("Computadores e notebooks");
    expect(screen.getByRole("combobox", {name:"Município"})).toHaveValue("São José dos Pinhais");
    expect(screen.getByLabelText("Modalidade de atendimento (opcional)")).toHaveValue("bench");
    expect(fixture.navigate).not.toHaveBeenCalled();
    submit();
    expect(fixture.navigate).toHaveBeenCalledExactlyOnceWith({to:"/tecnicos",search:expect.objectContaining({especialidade:"computadores",servico:"",cidade:"São José dos Pinhais",uf:"PR",modalidade:"bench"})});
  });
  it("opens existing help after accepting a valid suggestion, even without locality; never infers modality", () => {
    render(<Console />);
    fireEvent.click(screen.getByRole("tab", {name:"Descrever sintoma"}));
    fireEvent.change(screen.getByLabelText("O que está acontecendo?"), {target:{value:"Notebook não liga"}});
    fireEvent.click(screen.getByRole("button", {name:"Analisar sintoma"}));
    fireEvent.click(screen.getByRole("button", {name:"Continuar com sugestão"}));
    expect(fixture.help).toHaveBeenCalledExactlyOnceWith({initialProblem:"Notebook não liga",categorySlug:"computadores",service:"Computadores e notebooks",draftScope:"portal-lp4-sintoma",placement:"lp4-console-sintoma"});
    local();
    fireEvent.click(screen.getByRole("button", {name:"Continuar com sugestão"}));
    expect(fixture.help).toHaveBeenLastCalledWith({city:"São José dos Pinhais",uf:"PR",initialProblem:"Notebook não liga",categorySlug:"computadores",service:"Computadores e notebooks",draftScope:"portal-lp4-sintoma",placement:"lp4-console-sintoma"});
  });
  it("clears stale suggestions on edit and makes undecidable text a manual path", () => {
    render(<Console />); local();
    fireEvent.click(screen.getByRole("tab", {name:"Descrever sintoma"}));
    const input = screen.getByLabelText("O que está acontecendo?");
    fireEvent.change(input, {target:{value:"Notebook não liga"}});
    fireEvent.click(screen.getByRole("button", {name:"Analisar sintoma"}));
    fireEvent.change(input, {target:{value:"Notebook sem Wi-Fi"}});
    expect(screen.queryByRole("button", {name:"Usar categoria na busca"})).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", {name:"Analisar sintoma"}));
    expect(screen.getByText(/Não foi possível identificar/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", {name:"Continuar com atendimento"}));
    expect(fixture.help).toHaveBeenCalledExactlyOnceWith({city:"São José dos Pinhais",uf:"PR",initialProblem:"Notebook sem Wi-Fi",draftScope:"portal-lp4-sintoma",placement:"lp4-console-sintoma"});
  });
  it("allows discarding a suggestion and does not retain an inactive category on catalogue failure", () => {
    const {rerender} = render(<Console />);
    local(); fireEvent.click(screen.getByRole("tab", {name:"Descrever sintoma"}));
    const input = screen.getByLabelText("O que está acontecendo?");
    fireEvent.change(input, {target:{value:"Notebook não liga"}});
    fireEvent.click(screen.getByRole("button", {name:"Analisar sintoma"}));
    fireEvent.click(screen.getByRole("button", {name:"Descartar sugestão"}));
    expect(input).toHaveFocus();
    expect(screen.getByRole("button", {name:"Continuar com atendimento"})).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", {name:"Analisar sintoma"}));
    fixture.catalogError = true; rerender(<Console />);
    expect(screen.queryByRole("button", {name:"Usar categoria na busca"})).not.toBeInTheDocument();
    expect(screen.getByText(/Catálogo indisponível/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", {name:"Continuar com atendimento"}));
    expect(fixture.help.mock.lastCall?.[0]).not.toHaveProperty("categorySlug");
  });
  it("validates short input without blocking the original manual help path", () => {
    render(<Console />); local(); fireEvent.click(screen.getByRole("tab", {name:"Descrever sintoma"}));
    const input = screen.getByLabelText("O que está acontecendo?");
    fireEvent.change(input, {target:{value:"Notebook"}});
    fireEvent.click(screen.getByRole("button", {name:"Analisar sintoma"}));
    expect(screen.getByRole("alert")).toHaveTextContent("pelo menos 10 caracteres");
    expect(input).toHaveFocus();
    fireEvent.click(screen.getByRole("button", {name:"Continuar com atendimento"}));
    expect(fixture.help).toHaveBeenCalledOnce();
  });

  it("opens contextual help from quick search and the hero without navigation or automatic locality", () => {
    const ref = createRef<Lp4ConsoleHelp>();
    render(<Console helpRef={ref} />);
    select("Serviço ou especialidade","Reparo de notebook");
    select("Estado (UF)","PR");
    fireEvent.change(screen.getByLabelText("Modalidade de atendimento (opcional)"),{target:{value:"pickup_delivery"}});
    fireEvent.click(screen.getByRole("button",{name:"Pedir ajuda com a busca"}));
    expect(fixture.help).toHaveBeenCalledExactlyOnceWith({uf:"PR",categorySlug:"computadores",serviceSlug:"reparo-notebook",service:"Reparo de notebook",serviceModality:"pickup_delivery",draftScope:"portal-lp4-geral",placement:"lp4-console-busca"});
    select("Município","Curitiba");
    ref.current?.open();
    expect(fixture.help).toHaveBeenLastCalledWith(expect.objectContaining({city:"Curitiba",uf:"PR",serviceSlug:"reparo-notebook",serviceModality:"pickup_delivery",placement:"lp4-hero"}));
    expect(fixture.navigate).not.toHaveBeenCalled();
  });
  it("does not treat all, unconfirmed text, inactive catalogue or stale city as a service or location", () => {
    const {rerender} = render(<Console />);
    local(); select("Serviço ou especialidade","Todas as especialidades");
    fireEvent.click(screen.getByRole("button",{name:"Pedir ajuda com a busca"}));
    expect(fixture.help).toHaveBeenLastCalledWith({city:"São José dos Pinhais",uf:"PR",draftScope:"portal-lp4-geral",placement:"lp4-console-busca"});
    select("Serviço ou especialidade","Reparo de notebook");
    fixture.catalogError = true; rerender(<Console />);
    select("Estado (UF)","SP");
    fireEvent.change(screen.getByRole("combobox",{name:"Município"}),{target:{value:"Curitiba"}});
    fireEvent.click(screen.getByRole("button",{name:"Pedir ajuda com a busca"}));
    expect(fixture.help).toHaveBeenLastCalledWith({uf:"SP",draftScope:"portal-lp4-geral",placement:"lp4-console-busca"});
  });

});
