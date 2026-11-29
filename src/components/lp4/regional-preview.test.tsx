import { cleanup, fireEvent, render, screen, waitFor, act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnchorHTMLAttributes } from "react";
import type { PublicTechnician } from "@/lib/technicians.functions";
import { Lp4RegionalPreview, type RegionalPreviewRequest } from "./regional-preview";

const fixture = vi.hoisted(() => ({ lookup: vi.fn(), help: vi.fn(), links: vi.fn() }));
vi.mock("@/lib/technicians.functions", () => ({ listApprovedTechnicians: fixture.lookup }));
vi.mock("@/lib/free-search-help", () => ({ openFreeHelp: fixture.help }));
vi.mock("@/components/technician-avatar", () => ({ TechnicianAvatar: ({ name }: { name: string }) => <span aria-label={"Foto ou iniciais de " + name}/> }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, search, params, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & {to:string;search?:unknown;params?:unknown}) => {
    fixture.links({to,search,params});
    return <a href={to} {...props}/>;
  },
}));

const request: RegionalPreviewRequest = {
  filters: {especialidade:"redes",servico:"",cidade:"Curitiba",uf:"PR",bairro:"",regiao:"",prioridade:"regiao",pagina:1,modalidade:"remote"},
  serviceLabel:"Redes e conectividade",
};
const categories = [{slug:"redes",label:"Redes e conectividade",description:null}] as unknown as Parameters<typeof Lp4RegionalPreview>[0]["categories"];
const profile = (id: string, overrides: Partial<PublicTechnician> = {}): PublicTechnician => ({
  id, public_slug: "tecnico-" + id, display_name: "Perfil " + id, specialties:["redes"], service_slugs:[],
  city:"Curitiba", state_uf:"PR", neighborhood:null, region:null, bio:null, avatar_path:null,
  service_radius_km:null, coverage_city_ids:[], online_now:false, service_modalities:["remote"], ...overrides,
});
afterEach(() => { cleanup(); vi.resetAllMocks(); });

describe("LP4 regional preview", () => {
  it("reads the ranked canonical page and previews only up to three local matches, preserving their order", async () => {
    fixture.lookup.mockResolvedValue([
      profile("base"),
      profile("covered",{city:"Joinville",state_uf:"SC",coverage_cities:[{id:4106902,name:"Curitiba",uf:"PR"}]}),
      profile("state",{city:"Londrina",covers_entire_state:true}),
      profile("fourth"),
      profile("far",{city:"Curitiba",state_uf:"SP"}),
      profile("same-state",{city:"Londrina"}),
    ]);
    render(<Lp4RegionalPreview request={request} categories={categories}/>);
    expect(screen.getByRole("heading",{name:"Profissionais em Curitiba/PR"})).toHaveFocus();
    await screen.findByRole("link",{name:"Ver perfil de Perfil base"});
    expect(fixture.lookup).toHaveBeenCalledExactlyOnceWith({data:request.filters});
    expect(screen.getAllByRole("heading",{level:3}).map(node=>node.textContent)).toEqual(["Perfil base","Perfil covered","Perfil state"]);
    expect(screen.getByText("Cidade atendida declarada")).toBeInTheDocument();
    expect(screen.getByText("Atendimento estadual declarado")).toBeInTheDocument();
    expect(screen.getByText("Cidade-base: Joinville/SC")).toBeInTheDocument();
    expect(screen.getByText(/Há alternativas de outras localidades/)).toBeInTheDocument();
    expect(screen.queryByText("Perfil far")).not.toBeInTheDocument();
    expect(screen.queryByText("Perfil same-state")).not.toBeInTheDocument();
    expect(fixture.links).toHaveBeenCalledWith(expect.objectContaining({to:"/tecnicos",search:request.filters}));
    fireEvent.click(screen.getByRole("button",{name:"Pedir ajuda para encontrar um profissional"}));
    expect(fixture.help).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({city:"Curitiba",uf:"PR",categorySlug:"redes",serviceModality:"remote",placement:"lp4-regional-preview",draftScope:"portal-lp4-geral"}));
  });

  it("reports no associated profiles without claiming no service is available or displaying distant alternatives", async () => {
    fixture.lookup.mockResolvedValue([profile("remote",{city:"São Paulo",state_uf:"SP"})]);
    render(<Lp4RegionalPreview request={request} categories={categories}/>);
    expect(await screen.findByText(/Nenhum perfil associado à localidade/)).toBeInTheDocument();
    expect(screen.getByText(/Há alternativas de outras localidades/)).toBeInTheDocument();
    expect(screen.queryByRole("heading",{level:3})).not.toBeInTheDocument();
    expect(fixture.help).not.toHaveBeenCalled();
  });
  it("distinguishes failure from an empty result and retries only on explicit click", async () => {
    fixture.lookup.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce([]);
    render(<Lp4RegionalPreview request={request} categories={categories}/>);
    expect(await screen.findByRole("alert")).toHaveTextContent("Nenhum resultado foi presumido");
    expect(fixture.lookup).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button",{name:"Tentar novamente"}));
    expect(await screen.findByText(/Nenhum perfil associado à localidade/)).toBeInTheDocument();
    expect(fixture.lookup).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(/Há alternativas de outras localidades/)).not.toBeInTheDocument();
  });
  it("ignores stale responses after the requested area changes", async () => {
    let resolveFirst: (rows: PublicTechnician[])=>void = () => {};
    fixture.lookup.mockImplementationOnce(()=>new Promise<PublicTechnician[]>(resolve=>{resolveFirst=resolve;})).mockResolvedValueOnce([profile("new",{city:"São Paulo",state_uf:"SP"})]);
    const { rerender } = render(<Lp4RegionalPreview request={request} categories={categories}/>);
    expect(screen.getByRole("status")).toHaveTextContent("Consultando");
    rerender(<Lp4RegionalPreview request={{...request,filters:{...request.filters,cidade:"São Paulo",uf:"SP"}}} categories={categories}/>);
    await screen.findByRole("link",{name:"Ver perfil de Perfil new"});
    await act(async()=>{resolveFirst([profile("old")]);});
    expect(screen.queryByText("Perfil old")).not.toBeInTheDocument();
    await waitFor(()=>expect(screen.getByRole("link",{name:"Ver perfil de Perfil new"})).toBeInTheDocument());
  });
});
