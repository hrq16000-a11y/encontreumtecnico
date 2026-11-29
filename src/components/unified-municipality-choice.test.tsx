import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { UnifiedMunicipalityChoice } from "./unified-municipality-choice";

const catalog = vi.hoisted(() => ({items:[{id:4106902,name:"Curitiba",uf:"PR"},{id:4205407,name:"Florianópolis",uf:"SC"}],loading:false,error:false,retry:vi.fn()}));
vi.mock("@/hooks/use-national-municipalities",()=>({useNationalMunicipalities:()=>catalog}));
const lookup = vi.hoisted(()=>vi.fn());
vi.mock("@/lib/postal-locality", async original => ({...await original<typeof import("@/lib/postal-locality")>(),lookupPostalCandidate: lookup}));
afterEach(()=>{cleanup(); lookup.mockReset(); catalog.loading=false; catalog.error=false;});
describe("Localidade única: município ou CEP",()=>{
  it("resolve bairro e município ao digitar CEP completo, sem clique adicional", async()=>{
    lookup.mockResolvedValue({city:"Curitiba",uf:"PR",municipalityId:4106902,neighborhood:"Batel"});
    const onChange=vi.fn();
    render(<UnifiedMunicipalityChoice id="localidade" city="Florianópolis" uf="SC" onChange={onChange}/>);
    const field=screen.getByRole("combobox",{name:"Localidade"});
    expect(lookup).not.toHaveBeenCalled();
    fireEvent.change(field,{target:{value:"80000-000"}});
    await waitFor(()=>expect(onChange).toHaveBeenCalledExactlyOnceWith("Curitiba","PR",4106902,"Batel"),{timeout:2000});
    expect(lookup).toHaveBeenCalledTimes(1);
  });
  it("não consulta CEP parcial e descarta resposta atrasada após corrigir para outra cidade", async()=>{
    let resolve!: (value: unknown)=>void;
    lookup.mockImplementation(()=>new Promise(r=>{resolve=r;}));
    const onChange=vi.fn();
    render(<UnifiedMunicipalityChoice id="localidade" city="" uf="" onChange={onChange}/>);
    const field=screen.getByRole("combobox",{name:"Localidade"});
    fireEvent.change(field,{target:{value:"80000"}});
    expect(lookup).not.toHaveBeenCalled();
    fireEvent.change(field,{target:{value:"80000-000"}});
    await waitFor(()=>expect(lookup).toHaveBeenCalledTimes(1),{timeout:2000});
    fireEvent.change(field,{target:{value:"Florianopolis"}});
    resolve({city:"Curitiba",uf:"PR",municipalityId:4106902,neighborhood:"Batel"});
    await waitFor(()=>expect(onChange).toHaveBeenCalledExactlyOnceWith("Florianópolis","SC",4205407),{timeout:2000});
  });
  it("falha fechada para CEP cujo município não coincide com IBGE", async()=>{
    lookup.mockResolvedValue({city:"Curitiba",uf:"SC",municipalityId:4106902,neighborhood:"Batel"});
    const onChange=vi.fn();
    render(<UnifiedMunicipalityChoice id="localidade" city="Curitiba" uf="PR" onChange={onChange}/>);
    fireEvent.change(screen.getByRole("combobox",{name:"Localidade"}),{target:{value:"80000-000"}});
    await waitFor(()=>expect(screen.getByRole("alert").textContent).toContain("catálogo IBGE"),{timeout:2000});
    expect(onChange).not.toHaveBeenCalled();
  });
});
