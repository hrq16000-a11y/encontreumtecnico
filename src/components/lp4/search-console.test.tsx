import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnchorHTMLAttributes } from "react";
import { saveUiTextDraft, readUiTextDraft } from "@/lib/unsent-ui-draft";
import { Lp4SearchConsole } from "./search-console";

const fixture = vi.hoisted(() => ({ navigate: vi.fn(), help: vi.fn(), retry: vi.fn(), cityError: false, catalogError: false }));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => fixture.navigate,
  Link: ({to, search: _search, ...props}: AnchorHTMLAttributes<HTMLAnchorElement> & {to: string; search?: unknown}) => <a href={to} {...props} />,
}));
vi.mock("@/hooks/use-active-categories", () => ({ useActiveCategories: () => ({
  categories: fixture.catalogError ? [] : [{slug:"computadores", label:"Computadores e notebooks", description:"informática"}], loading:false, error: fixture.catalogError,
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
  it("confirms active service and IBGE municipality by keyboard and passes only canonical filters", () => {
    render(<Lp4SearchConsole />);
    select("Serviço ou especialidade", "reparo de notebook");
    local();
    expect(screen.getByText("São José dos Pinhais/PR",{exact:true})).toBeInTheDocument();
    submit();
    expect(fixture.navigate).toHaveBeenCalledExactlyOnceWith({to:"/tecnicos",search:{
      especialidade:"computadores",servico:"reparo-notebook",cidade:"São José dos Pinhais",uf:"PR",bairro:"",regiao:"",prioridade:"regiao",pagina:1,
    }});
  });
  it("never substitutes arbitrary text or starts a nationwide search implicitly", () => {
    render(<Lp4SearchConsole />);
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
    render(<Lp4SearchConsole />);
    select("Serviço ou especialidade","Todas as especialidades"); local();
    select("Estado (UF)","Sao Paulo");
    submit();
    expect(fixture.navigate).not.toHaveBeenCalled();
    select("Município","Sao Paulo"); submit();
    expect(fixture.navigate).toHaveBeenCalledWith({to:"/tecnicos",search:expect.objectContaining({especialidade:"Todas",cidade:"São Paulo",uf:"SP"})});
  });
  it("has a deliberate national fallback and retry after catalogue failure", () => {
    fixture.cityError = true; fixture.catalogError = true;
    render(<Lp4SearchConsole />); select("Estado (UF)","PR");
    expect(screen.getByText(/Parte do catálogo está indisponível/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"Tentar novamente"}));
    expect(fixture.retry).toHaveBeenCalledOnce();
    expect(screen.getByRole("link",{name:"Diretório nacional"})).toHaveAttribute("href","/tecnicos");
    submit(); expect(fixture.navigate).not.toHaveBeenCalled();
  });
  it("passes symptom and confirmed locality to the existing contextual modal, without navigating or storing text in search draft", () => {
    render(<Lp4SearchConsole />);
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
    const {unmount} = render(<Lp4SearchConsole />);
    expect(screen.getByRole("combobox",{name:"Serviço ou especialidade"})).toHaveValue("Reparo de notebook");
    expect(screen.getByRole("combobox",{name:"Município"})).toHaveValue("São José dos Pinhais");
    unmount();
    fixture.catalogError = true; render(<Lp4SearchConsole />); submit();
    expect(fixture.navigate).not.toHaveBeenCalled();
    expect(readUiTextDraft("home")).toEqual({specialty:"home-other",uf:"SP"});
  });
});
