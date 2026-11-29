import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Lp4AssistanceGate, Lp4DraftResume } from "./assistance-entry";
import { assistanceDraftOrigin, readAssistanceDraft, saveAssistanceDraft, type AssistanceDraft } from "@/lib/assistance-draft";
import type { FreeHelpContext } from "@/lib/free-search-help";

const help = vi.hoisted(() => vi.fn());
vi.mock("@/lib/free-search-help", () => ({openFreeHelp: help}));
const scope = "portal-lp4-sintoma";
const first: FreeHelpContext = {draftScope: scope, placement:"lp4-console-sintoma", initialProblem:"Notebook não liga", categorySlug:"computadores",service:"Computadores e notebooks",city:"Curitiba",uf:"PR"};
const second: FreeHelpContext = {...first, initialProblem:"Wi-Fi não conecta", categorySlug:"redes",service:"Redes e conectividade"};
const draft: AssistanceDraft = {origin:assistanceDraftOrigin(first),mode:"managed",step:2,name:"Visitante sintético",email:"ficticio@example.test",service:"Computadores e notebooks",when:"Amanhã",problem:"Notebook não liga depois de atualização",city:"Curitiba",uf:"PR",neighborhood:"",requestId:"78af4122-a5c7-4f2b-8c32-f88bc7899b00",attribution:{sourcePath:"/lp4",placement:"lp4-console-sintoma",utmSource:"google"}};
afterEach(()=>{cleanup();sessionStorage.clear();vi.clearAllMocks();});

describe("LP4 resume and intent safety", ()=>{
  it("restores the exact opening intent after reload without displaying private data in hero", ()=>{
    saveAssistanceDraft(scope,draft);
    render(<Lp4DraftResume/>);
    expect(screen.queryByText(/Notebook|ficticio|Visitante sintético|78af4122/)).toBeNull();
    fireEvent.click(screen.getByRole("button",{name:"Retomar atendimento por sintoma"}));
    expect(help).toHaveBeenCalledExactlyOnceWith(first);
    expect(readAssistanceDraft(scope)).toMatchObject({problem:draft.problem,step:2,attribution:draft.attribution,requestId:draft.requestId});
  });
  it("offers an explicit choice before rendering a different intent, and resumes original context without replacing the draft", ()=>{
    saveAssistanceDraft(scope,draft);
    const renderFunnel=vi.fn(()=> <p>Funil canônico</p>);
    render(<Lp4AssistanceGate context={second} renderFunnel={renderFunnel}/>);
    expect(renderFunnel).not.toHaveBeenCalled();
    expect(readAssistanceDraft(scope)?.requestId).toBe(draft.requestId);
    fireEvent.click(screen.getByRole("button",{name:"Retomar pedido anterior"}));
    expect(renderFunnel).toHaveBeenLastCalledWith(first);
    expect(readAssistanceDraft(scope)?.problem).toBe(draft.problem);
  });
  it("allows explicit replacement only for an unsent non-uncertain draft, including legacy", ()=>{
    const {origin: _origin, ...legacy} = draft;
    saveAssistanceDraft(scope,legacy);
    const renderFunnel=vi.fn(()=>null);
    render(<Lp4AssistanceGate context={second} renderFunnel={renderFunnel}/>);
    expect(renderFunnel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button",{name:/Começar novo pedido/}));
    expect(renderFunnel).toHaveBeenLastCalledWith(second);
    expect(readAssistanceDraft(scope)).toBeNull();
  });
  it("does not allow overwriting an unresolved protocol with another context", ()=>{
    saveAssistanceDraft(scope,{...draft,submissionUncertain:true});
    const renderFunnel=vi.fn(()=>null);
    render(<Lp4AssistanceGate context={second} renderFunnel={renderFunnel}/>);
    expect(screen.queryByRole("button",{name:/Começar novo pedido/})).toBeNull();
    expect(screen.getByText(/confirmação está pendente/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"Retomar pedido anterior"}));
    expect(renderFunnel).toHaveBeenLastCalledWith(first);
    expect(readAssistanceDraft(scope)?.submissionUncertain).toBe(true);
  });
  it("rechecks a conflict before resuming if the previous request resolved", ()=>{
    saveAssistanceDraft(scope,draft);
    const renderFunnel=vi.fn(()=>null);
    render(<Lp4AssistanceGate context={second} renderFunnel={renderFunnel}/>);
    sessionStorage.clear();
    fireEvent.click(screen.getByRole("button",{name:"Retomar pedido anterior"}));
    expect(screen.getByRole("status")).toHaveTextContent(/não está mais disponível/);
    expect(renderFunnel).not.toHaveBeenCalled();
  });
  it("same confirmed intent uses original wizard, never another scope", ()=>{
    saveAssistanceDraft(scope,draft);
    const renderFunnel=vi.fn(()=>null);
    const {rerender}=render(<Lp4AssistanceGate context={first} renderFunnel={renderFunnel}/>);
    expect(renderFunnel).toHaveBeenLastCalledWith(first);
    rerender(<Lp4AssistanceGate key="general" context={{draftScope:"portal-lp4-geral",placement:"lp4-hero"}} renderFunnel={renderFunnel}/>);
    expect(renderFunnel).toHaveBeenLastCalledWith({draftScope:"portal-lp4-geral",placement:"lp4-hero"});
  });
  it("does not show a stale resume after expiry, and refreshes after dialog close",()=>{
    saveAssistanceDraft(scope,draft);
    render(<Lp4DraftResume />);
    const button=screen.getByRole("button",{name:"Retomar atendimento por sintoma"});
    sessionStorage.clear(); fireEvent.click(button);
    expect(help).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("não está mais disponível");
  });
});
