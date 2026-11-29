import { render, screen, fireEvent } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
const rpc=vi.hoisted(()=>vi.fn());
vi.mock("@/integrations/supabase/client",()=>({supabase:{rpc,from:()=>({select:()=>({order:async()=>({data:[{slug:"computadores",label:"Computadores"}],error:null})})})}}));
import { AdminEditorialKnowledge } from "./admin-editorial-knowledge";
const id="00000000-0000-4000-8000-000000000001";
const actor="00000000-0000-4000-8000-000000000002";
const record={id,kind:"guide",slug:"guia-teste",revision:1,status:"draft",action:"create",payload:{title:"Guia de teste",summary:"Resumo",body:"Texto original"},reason:"Motivo de teste",changed_at:"2026-11-29T00:00:00.000Z",actor_id:actor};
function fill(label:string,value:string){fireEvent.change(screen.getByLabelText(label),{target:{value}});}
function assertRead(entryId:string|null){expect(rpc.mock.calls).toContainEqual(["eut_admin_knowledge_read",{p_entry_id:entryId,p_limit:21,p_offset:0}]);}
function openNew(){fireEvent.click(screen.getByRole("button",{name:"Novo conteúdo"}));fill("Slug","guia-teste");fill("Título","Guia de teste");fill("Resumo","Resumo");fill("Conteúdo editorial","Texto original");fill("Motivo da alteração","Motivo de teste");}

describe("AdminEditorialKnowledge — no real network or writes",()=>{
  beforeEach(()=>rpc.mockReset());
  it("shows read failure instead of claiming zero records or allowing writes",async()=>{
    rpc.mockResolvedValue({data:null,error:{code:"42501"}});render(<AdminEditorialKnowledge />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Acesso negado");
    expect(screen.getByRole("button",{name:"Novo conteúdo"})).toBeDisabled();
    expect(screen.queryByText("Nenhum registro persistido nesta página.")).not.toBeInTheDocument();
  });
  it("creates a private draft using expected revision zero and shows success only after RPC acknowledgement",async()=>{
    rpc.mockImplementation(async(name:string,args?:{p_entry_id:string|null})=>name==="eut_admin_knowledge_write"?{data:{id,revision:1,status:"draft"},error:null}:{data:args?.p_entry_id?[record]:[],error:null});
    render(<AdminEditorialKnowledge />);await screen.findByText("Nenhum registro persistido nesta página.");openNew();
    fireEvent.click(screen.getByRole("button",{name:"Cadastrar rascunho"}));
    expect(await screen.findByText("Revisão gravada no banco. Nenhum conteúdo publicado no site.")).toBeInTheDocument();
    expect(rpc.mock.calls.filter(call=>call[0]==="eut_admin_knowledge_write").map(call=>call[1])).toEqual([expect.objectContaining({p_entry_id:null,p_expected_revision:0,p_kind:"guide",p_slug:"guia-teste",p_action:"create",p_payload:expect.objectContaining({title:"Guia de teste",body:"Texto original"})})]);
    expect(await screen.findByRole("heading",{name:"Editar ficha · revisão 1"})).toBeInTheDocument();assertRead(null);assertRead(id);
  });
  it("copies existing editorial content only into a local form",async()=>{
    rpc.mockResolvedValue({data:[],error:null});render(<AdminEditorialKnowledge />);await screen.findByText("Nenhum registro persistido nesta página.");
    fireEvent.click(screen.getByText(/Guias existentes/));fireEvent.click(screen.getAllByRole("button",{name:"Copiar como rascunho"})[0]!);
    expect(screen.getByLabelText("Conteúdo editorial")).not.toHaveValue("");
    expect((screen.getByLabelText("Nota de fonte (opcional)") as HTMLTextAreaElement).value).toContain("src/lib/");
    expect(rpc.mock.calls.every(call=>call[0]!=="eut_admin_knowledge_write")).toBe(true);
  });
  it("keeps edited content on stale revision and prevents approval of unsaved changes",async()=>{
    rpc.mockImplementation(async(name:string,args?:{p_entry_id:string|null})=>name==="eut_admin_knowledge_write"?{data:null,error:{code:"40001"}}:{data:args?.p_entry_id?[record]:[{...record,payload:{title:record.payload.title,summary:record.payload.summary}}],error:null});
    render(<AdminEditorialKnowledge />);fireEvent.click(await screen.findByRole("button",{name:"Abrir ficha"}));await screen.findByRole("heading",{name:"Editar ficha · revisão 1"});
    fill("Conteúdo editorial","Texto ainda não gravado");fill("Motivo da alteração","Motivo de alteração");
    expect(screen.getByRole("button",{name:"Enviar para revisão"})).toBeDisabled();
    fireEvent.click(screen.getByRole("button",{name:"Salvar revisão"}));
    expect(await screen.findByRole("alert")).toHaveTextContent("Revisão desatualizada");
    expect(screen.getByLabelText("Conteúdo editorial")).toHaveValue("Texto ainda não gravado");
    expect(rpc.mock.calls.filter(call=>call[0]==="eut_admin_knowledge_write").map(call=>call[1])).toEqual([expect.objectContaining({p_entry_id:id,p_expected_revision:1,p_action:"save",p_kind:null,p_slug:null})]);
    expect(screen.queryByText(/Revisão gravada no banco/)).not.toBeInTheDocument();assertRead(null);assertRead(id);
  });
  it("uses null payload for internal approval and never exposes a publish action",async()=>{
    const reviewing={...record,status:"in_review",revision:2,action:"review"};
    const approved={...record,status:"approved",revision:3,action:"approve"};let saved=false;
    rpc.mockImplementation(async(name:string,args?:{p_entry_id:string|null})=>{if(name==="eut_admin_knowledge_write"){saved=true;return {data:{id,revision:3,status:"approved"},error:null};}return {data:args?.p_entry_id?(saved?[approved,reviewing,record]:[reviewing,record]):[reviewing],error:null};});
    render(<AdminEditorialKnowledge />);fireEvent.click(await screen.findByRole("button",{name:"Abrir ficha"}));await screen.findByRole("heading",{name:"Editar ficha · revisão 2"});
    expect(screen.getByLabelText("Conteúdo editorial")).toBeDisabled();fill("Motivo da alteração","Motivo para aprovar");fireEvent.click(screen.getByRole("button",{name:"Aprovar internamente"}));
    await screen.findByRole("heading",{name:"Editar ficha · revisão 3"});
    expect(rpc.mock.calls.filter(call=>call[0]==="eut_admin_knowledge_write").map(call=>call[1])).toEqual([expect.objectContaining({p_entry_id:id,p_expected_revision:2,p_action:"approve",p_payload:null})]);
    expect(screen.queryByRole("button",{name:/publicar/i})).not.toBeInTheDocument();
    expect(screen.getByRole("button",{name:"Reabrir rascunho"})).toBeEnabled();assertRead(null);assertRead(id);
  });
});
