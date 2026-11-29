import { render, screen, fireEvent, within, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
const rpc=vi.hoisted(()=>vi.fn());
vi.mock("@/integrations/supabase/client",()=>({supabase:{rpc,from:(table:string)=>({select:()=>({eq:()=>({order:()=>({range:async()=>({data:table==="eut_service_categories"?[{slug:"computadores",label:"Computadores"}]:[{slug:"fixture-service",label:"Serviço de teste",category_slug:"computadores"}],error:null})})})})})}}));
vi.mock("@/hooks/use-municipalities",()=>({useMunicipalities:(uf:string)=>({cities:uf==="PR"?[{id:9999999,name:"Município de teste",uf:"PR"}]:[],loading:false,error:false,retry:vi.fn()})}));
import { AdminPriceReferences } from "./admin-price-references";
const id="00000000-0000-4000-8000-000000000001",actor="00000000-0000-4000-8000-000000000002";
const payload={title:"Referência de teste",category_slug:"computadores",service_slug:"fixture-service",scope:"municipality",municipality_id:9999999,uf:"PR",region_label:null,modality:"onsite_customer",complexity:"unknown",urgency:"standard",currency:"BRL",amount:{min_cents:100,max_cents:200,reference_cents:null,unit:"service"},composition:{labor:null,materials:null,travel:null},source_org:"Fonte de fixture",source_url:null,evidence_ref:"fixture-A",methodology:"Método de teste",source_scope:"Escopo de teste",observed_on:"2020-01-01",valid_until:"2099-12-31",exposure_intent:false};
const record={id,kind:"service",slug:"fixture-preco",revision:1,status:"draft",action:"create",payload,reason:"Motivo de teste",changed_at:"2020-01-01T00:00:00Z",created_at:"2020-01-01T00:00:00Z",actor_id:actor,created_by:actor};
const listRecord={...record,payload:{...payload,source_url:undefined,evidence_ref:undefined,methodology:undefined}};
function fill(name:string,value:string){fireEvent.change(screen.getByLabelText(name,{exact:true}),{target:{value}});}
function choose(name:string,query:string,option:RegExp){
  const input=screen.getByRole("combobox",{name});
  fireEvent.focus(input);fireEvent.change(input,{target:{value:query}});
  fireEvent.click(within(screen.getByRole("listbox")).getByRole("option",{name:option}));
}
async function openNew(){
  fireEvent.click(await screen.findByRole("button",{name:"Nova referência"}));
  await waitFor(()=>expect(screen.getByRole("combobox",{name:"Categoria"})).toBeEnabled());
  fill("Slug","fixture-preco");fill("Título da referência","Referência de teste");
  choose("Categoria","computadores",/Computadores/);choose("Serviço / especialidade","servico",/Serviço de teste/);
  choose("Estado (UF)","parana",/Paraná/);choose("Município IBGE","municipio",/Município de teste/);
  fill("Modalidade","onsite_customer");fill("Complexidade","unknown");fill("Urgência","standard");
  fill("Faixa · mínimo (R$)","1,00");fill("Faixa · máximo (R$)","2");fill("Faixa · unidade","service");
  fill("Organização / fonte","Fonte de fixture");fill("Código opaco de evidência (opcional)","fixture-A");
  fill("Escopo da evidência","Escopo de teste");fill("Método de levantamento","Método de teste");
  fill("Data de observação","2020-01-01");fill("Válida até","2099-12-31");fill("Motivo da alteração","Motivo de teste");
}
describe("AdminPriceReferences — mocked RPC only",()=>{
  // beforeEach must return void: returning the mock registers it as a cleanup callback.
  beforeEach(()=>{rpc.mockReset();});
  it("denies access rather than claiming an empty list",async()=>{
    rpc.mockResolvedValue({data:null,error:{code:"42501"}});render(<AdminPriceReferences/>);
    expect(await screen.findByRole("alert")).toHaveTextContent("Acesso negado");
    expect(screen.getByRole("button",{name:"Nova referência"})).toBeDisabled();
    expect(screen.queryByText("Nenhuma referência persistida nesta página.")).not.toBeInTheDocument();
  });
  it("creates private draft using selected canonical service and municipality; preserves null unknowns",async()=>{
    rpc.mockImplementation(async(name:string,args:{p_reference_id?:string})=>name==="eut_admin_price_reference_write"?{data:{id,revision:1,status:"draft"},error:null}:{data:args.p_reference_id?[record]:[],error:null});
    render(<AdminPriceReferences/>);await screen.findByText("Nenhuma referência persistida nesta página.");await openNew();
    fireEvent.click(screen.getByRole("button",{name:"Cadastrar referência"}));
    expect(await screen.findByText("Revisão registrada. Nenhum preço foi publicado.")).toBeInTheDocument();
    expect(rpc.mock.calls.filter(c=>c[0]==="eut_admin_price_reference_write")).toEqual([["eut_admin_price_reference_write",expect.objectContaining({p_reference_id:null,p_expected_revision:0,p_kind:"service",p_action:"create",p_payload:expect.objectContaining({service_slug:"fixture-service",municipality_id:9999999,amount:{min_cents:100,max_cents:200,reference_cents:null,unit:"service"},composition:{labor:null,materials:null,travel:null}})})]]);
    expect(await screen.findByRole("heading",{name:"Ficha de preço · revisão 1"})).toBeInTheDocument();
  });
  it("keeps page filters explicitly local and avoids loading private source until a detail is opened",async()=>{
    rpc.mockImplementation(async(_name:string,args:{p_reference_id?:string})=>({data:args.p_reference_id?[record]:[listRecord],error:null}));render(<AdminPriceReferences/>);
    await screen.findByText("Referência de teste");fill("Buscar nesta página","sem resultado");
    expect(screen.getByText("Nenhuma referência corresponde aos filtros desta página.")).toBeInTheDocument();
    fill("Buscar nesta página","referencia");expect(screen.getByRole("button",{name:"Abrir referência"})).toBeInTheDocument();
    expect(rpc.mock.calls).toEqual([["eut_admin_price_reference_read",{p_reference_id:null,p_limit:21,p_offset:0}]]);
    fireEvent.click(screen.getByRole("button",{name:"Abrir referência"}));await screen.findByRole("heading",{name:"Ficha de preço · revisão 1"});
    expect(screen.getByLabelText("Código opaco de evidência (opcional)")).toHaveValue("fixture-A");
  });
  it("does not send stale or ambiguous confirmation as success; keeps draft",async()=>{
    rpc.mockImplementation(async(name:string,args:{p_reference_id?:string})=>name==="eut_admin_price_reference_write"?{data:null,error:{code:"40001"}}:{data:args.p_reference_id?[record]:[listRecord],error:null});
    render(<AdminPriceReferences/>);fireEvent.click(await screen.findByRole("button",{name:"Abrir referência"}));await screen.findByRole("heading",{name:"Ficha de preço · revisão 1"});
    await waitFor(()=>expect(screen.getByRole("combobox",{name:"Categoria"})).toBeEnabled());fill("Título da referência","Edição não gravada");fill("Motivo da alteração","Motivo de teste");
    expect(screen.getByRole("button",{name:"Enviar para revisão"})).toBeDisabled();
    fireEvent.click(screen.getByRole("button",{name:"Salvar revisão"}));
    expect(await screen.findByRole("alert")).toHaveTextContent("Revisão desatualizada");
    expect(screen.getByLabelText("Título da referência")).toHaveValue("Edição não gravada");
    expect(screen.queryByText("Revisão registrada. Nenhum preço foi publicado.")).not.toBeInTheDocument();
  });
  it("approves only the saved revision with null payload; no publish button",async()=>{
    const inReview={...record,revision:2,status:"in_review",action:"review"},approved={...record,revision:3,status:"approved",action:"approve"};
    let saved=false;rpc.mockImplementation(async(name:string,args:{p_reference_id?:string})=>{if(name==="eut_admin_price_reference_write"){saved=true;return {data:{id,revision:3,status:"approved"},error:null};}return {data:args.p_reference_id?(saved?[approved,inReview,record]:[inReview,record]):[inReview],error:null};});
    render(<AdminPriceReferences/>);fireEvent.click(await screen.findByRole("button",{name:"Abrir referência"}));await screen.findByRole("heading",{name:"Ficha de preço · revisão 2"});
    fill("Motivo da alteração","Fonte conferida em teste");fireEvent.click(screen.getByRole("button",{name:"Aprovar internamente"}));
    await screen.findByRole("heading",{name:"Ficha de preço · revisão 3"});
    expect(rpc.mock.calls.filter(c=>c[0]==="eut_admin_price_reference_write")).toEqual([["eut_admin_price_reference_write",expect.objectContaining({p_reference_id:id,p_expected_revision:2,p_action:"approve",p_payload:null})]]);
    expect(screen.queryByRole("button",{name:/publicar/i})).not.toBeInTheDocument();
    expect(screen.getByRole("button",{name:"Reabrir rascunho"})).toBeEnabled();
  });
  it("locks retry on an unconfirmed write without clearing form",async()=>{
    rpc.mockImplementation(async(name:string)=>name==="eut_admin_price_reference_write"?{data:{id,revision:99,status:"draft"},error:null}:{data:[],error:null});
    render(<AdminPriceReferences/>);await screen.findByText("Nenhuma referência persistida nesta página.");await openNew();
    fireEvent.click(screen.getByRole("button",{name:"Cadastrar referência"}));
    expect(await screen.findByRole("alert")).toHaveTextContent("Gravação não confirmada");
    expect(screen.getByRole("button",{name:"Cadastrar referência"})).toBeDisabled();
    expect(screen.getByLabelText("Título da referência")).toHaveValue("Referência de teste");
    expect(rpc.mock.calls.filter(c=>c[0]==="eut_admin_price_reference_write")).toHaveLength(1);
  });
});
