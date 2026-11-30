import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AssistanceFunnel } from "./assistance-funnel";
import { guideDraftScope, portalHelpContext } from "@/lib/free-search-help";
import { readAssistanceDraft } from "@/lib/assistance-draft";

const directoryMock = vi.hoisted(() => ({
  regional: null as import("@/lib/regional-suggestion").RegionalSuggestion | null,
  draft: null as import("@/lib/assistance-draft").AssistanceDraft | null,
  navigate: vi.fn(),
  openSavedLeadWhatsApp: vi.fn(),
  servicesLoading: false,
  categories: [
    { slug: "computadores", label: "Computadores e notebooks" },
    { slug: "redes", label: "Redes e conectividade" },
  ],
  services: [
    { slug: "formatacao-de-notebooks", label: "Formatação de notebooks", category_slug: "computadores" },
  ],
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => directoryMock.navigate }));
vi.mock("@/lib/assistance-whatsapp", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/assistance-whatsapp")>(),
  openSavedLeadWhatsApp: directoryMock.openSavedLeadWhatsApp,
}));
vi.mock("@/hooks/use-active-categories", () => ({
  useActiveCategories: () => ({ categories: directoryMock.categories, loading: false, error: false }),
}));
vi.mock("@/hooks/use-active-services", () => ({
  useActiveServices: () => ({ services: directoryMock.services, loading: directoryMock.servicesLoading, error: false }),
}));
vi.mock("@/hooks/use-regional-suggestion", () => ({ useRegionalSuggestion: () => ({ area: directoryMock.regional, loading: false }) }));
vi.mock("@/hooks/use-municipalities", () => ({
  normalizedCityText: (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(),
  useMunicipalities: (uf: string) => ({
    cities: uf === "PR"
      ? [{ id: 4106902, name: "Curitiba", uf: "PR" }]
      : uf === "SC" ? [{ id: 4205407, name: "Florianópolis", uf: "SC" }] : [],
    loading: false, error: false, retry: vi.fn(),
  }),
}));
vi.mock("@/hooks/use-national-municipalities", () => ({useNationalMunicipalities: () => ({items:[{id:4106902,name:"Curitiba",uf:"PR"},{id:4205407,name:"Florianópolis",uf:"SC"}],loading:false,error:false,retry:vi.fn()})}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn() } }));
vi.mock("@/lib/assistance-draft", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/assistance-draft")>(),
  readAssistanceDraft: vi.fn(() => directoryMock.draft),
  saveAssistanceDraft: vi.fn(),
  clearAssistanceDraft: vi.fn(),
}));

afterEach(() => {
  cleanup(); sessionStorage.clear();
  directoryMock.draft = null;
  directoryMock.servicesLoading = false;
  directoryMock.regional = null;
  directoryMock.navigate.mockReset();
  directoryMock.openSavedLeadWhatsApp.mockReset();
  vi.clearAllMocks();
});

describe("Localidade do atendimento guiado", () => {
  it("abre direto na etapa final com dossiê preenchido e grava o contexto no painel", async () => {
    const insert = vi.fn().mockResolvedValue({error:null});
    const {supabase} = await import("@/integrations/supabase/client");
    vi.mocked(supabase.from).mockReturnValue({insert} as never);
    const context = {
      mode: "managed" as const,
      service: "Computadores e notebooks",
      initialProblem: "Meu celular Samsung A54 travou e não abre os aplicativos; erro: E-01; contexto: empresa.",
      draftScope: "portal-home-sintoma" as const,
      triagePrepared: true,
      triageDossier: {
        summary: "Celular com travamentos que impedem abrir aplicativos.",
        equipment: "Celular / smartphone",
        symptoms: ["Travamentos ou congelamentos"],
        urgency: "unknown" as const,
        nextStep: "A equipe vai revisar o relato e confirmar a modalidade adequada antes de qualquer atendimento.",
      },
      modalityGuidance: "A modalidade será confirmada pela equipe após entender o problema.",
    };
    render(<AssistanceFunnel context={context} onClose={vi.fn()} />);
    expect(screen.getByText(/falta confirmar seu contato/)).toBeTruthy();
    expect(screen.getByText(/Celular \/ smartphone/)).toBeTruthy();
    expect(screen.getByText("Marca relatada:")).toBeTruthy();
    expect(screen.getByText("Samsung")).toBeTruthy();
    expect(screen.getByText("Modelo relatado:")).toBeTruthy();
    expect(screen.getByText("A54")).toBeTruthy();
    expect(screen.getByText("Erro relatado:")).toBeTruthy();
    expect(screen.getByText("E-01")).toBeTruthy();
    expect(screen.getByText("Contexto relatado:")).toBeTruthy();
    expect(screen.getByText("Empresarial")).toBeTruthy();
    expect(screen.getByRole("button", {name:"Continuar pelo WhatsApp"})).toBeDisabled();
    expect(screen.queryByRole("button", {name:"Registrar pedido"})).toBeNull();
    expect(screen.queryByRole("textbox", {name:/Qual problema está acontecendo/})).toBeNull();
    fireEvent.change(screen.getByRole("textbox", {name:/Seu nome/}), {target:{value:"Cliente sintético"}});
    fireEvent.change(screen.getByRole("textbox", {name:/WhatsApp/}), {target:{value:"41999991234"}});
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", {name:"Continuar pelo WhatsApp"}));
    await waitFor(() => expect(screen.getByText("Pedido registrado!")).toBeTruthy());
    expect(insert).toHaveBeenCalledTimes(1);
    expect(directoryMock.openSavedLeadWhatsApp).toHaveBeenCalledExactlyOnceWith(insert.mock.calls[0]?.[0]);
    expect(insert.mock.calls[0]?.[0].message).toContain("Dossiê inicial da triagem");
    expect(insert.mock.calls[0]?.[0].message).toContain("Equipamento identificado: Celular / smartphone");
    expect(insert.mock.calls[0]?.[0].message).toContain("Sintomas relatados: Travamentos ou congelamentos");
    expect(insert.mock.calls[0]?.[0].message).toContain("Urgência: A combinar — não informado");
    expect(insert.mock.calls[0]?.[0].message).toContain("Marca relatada: Samsung");
    expect(insert.mock.calls[0]?.[0].message).toContain("Modelo relatado: A54");
    expect(insert.mock.calls[0]?.[0].message).toContain("Erro relatado: E-01");
    expect(insert.mock.calls[0]?.[0].message).toContain("Contexto relatado: Empresarial");
    expect(screen.getByRole("link", {name:/Abrir WhatsApp com mensagem pronta/})).toBeTruthy();
  });

  it("não reaproveita detalhes declarados quando o visitante corrige o relato", async () => {
    const insert = vi.fn().mockResolvedValue({error:null});
    const {supabase} = await import("@/integrations/supabase/client");
    vi.mocked(supabase.from).mockReturnValue({insert} as never);
    render(<AssistanceFunnel context={{
      mode:"managed", service:"Computadores e notebooks", draftScope:"portal-home-sintoma", triagePrepared:true,
      initialProblem:"Meu notebook Dell XPS13 não liga; erro: E-01.",
      triageDossier:{summary:"Notebook não liga.",equipment:"Notebook",symptoms:[],urgency:"unknown",nextStep:"Revisar."},
    }} onClose={vi.fn()} />);
    expect(screen.getByText("Dell")).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:"Voltar ao problema"}));
    fireEvent.change(screen.getByRole("textbox",{name:/Qual problema está acontecendo/}),{target:{value:"Minha impressora deixou de funcionar."}});
    fireEvent.click(screen.getByRole("button",{name:"Continuar"}));
    expect(screen.queryByText("Dell")).toBeNull();
    expect(screen.getByText(/O dossiê inicial será desconsiderado/)).toBeTruthy();
    fireEvent.change(screen.getByRole("textbox",{name:/Seu nome/}),{target:{value:"Cliente sintético"}});
    fireEvent.change(screen.getByRole("textbox",{name:/WhatsApp/}),{target:{value:"41999991234"}});
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button",{name:"Continuar pelo WhatsApp"}));
    await waitFor(()=>expect(screen.getByText("Pedido registrado!")).toBeTruthy());
    const message=insert.mock.calls[0]?.[0].message;
    expect(message).toContain("Minha impressora deixou de funcionar.");
    expect(message).not.toContain("Marca relatada:");
    expect(message).not.toContain("Dossiê inicial da triagem");
  });

  it("reaproveita uma localização já escolhida na Home sem perguntar novamente", async () => {
    const { rememberServiceLocality } = await import("@/lib/service-locality");
    rememberServiceLocality({city:"Florianópolis",uf:"SC",neighborhood:"Centro",source:"manual"});
    directoryMock.regional = {city:"Curitiba",uf:"PR",neighborhood:"",source:"ip"};
    directoryMock.draft = {mode:"managed",step:2,name:"",email:"",service:"Outro serviço",when:"Amanhã",problem:"Equipamento não liga há dois dias",city:"",uf:"",neighborhood:""};
    render(<AssistanceFunnel context={portalHelpContext("contato")} onClose={vi.fn()} />);
    await waitFor(() => expect(screen.getByText("Florianópolis/SC")).toBeTruthy());
    expect(screen.queryByRole("combobox",{name:"Localidade"})).toBeNull();
    expect(screen.queryByRole("combobox",{name:"Estado (UF)"})).toBeNull();
  });
  it("preenche região por IP mesmo em rascunho anteriormente vazio", async () => {
    directoryMock.regional = {city:"Curitiba",uf:"PR",neighborhood:"",source:"ip"};
    directoryMock.draft = {mode:"managed",step:2,name:"",email:"",service:"Outro serviço",when:"Amanhã",problem:"Equipamento não liga há dois dias",city:"",uf:"",neighborhood:""};
    render(<AssistanceFunnel context={portalHelpContext("contato")} onClose={vi.fn()} />);
    await waitFor(() => expect(screen.getByText("Curitiba/PR")).toBeTruthy());
    expect(screen.getByText(/Sugerida pelo IP/)).toBeTruthy();
    expect(screen.queryByRole("combobox",{name:"Estado (UF)"})).toBeNull();
    expect(screen.queryByRole("button",{name:"Usar minha localização"})).toBeNull();
  });
  it("explica a descrição exigida e oferece GPS somente se não houver região válida", () => {
    render(<AssistanceFunnel context={{mode:"managed",service:"Outro serviço"}} onClose={vi.fn()} />);
    const issue = screen.getByRole("textbox", {name:/Qual problema/});
    expect(issue.hasAttribute("required")).toBe(true);
    fireEvent.click(screen.getByRole("button",{name:/Continuar/}));
    expect(screen.getByRole("alert").textContent).toContain("10 caracteres");
    fireEvent.change(issue,{target:{value:"Equipamento não está funcionando"}});
    fireEvent.click(screen.getByRole("button",{name:/Continuar/}));
    expect(screen.getByRole("button",{name:"Usar minha localização"})).toBeTruthy();
  });
  it("registra nome e WhatsApp sem e-mail, somente após autorização e confirmação", async () => {
    const insert = vi.fn().mockResolvedValue({error:null});
    const {supabase} = await import("@/integrations/supabase/client");
    vi.mocked(supabase.from).mockReturnValue({insert} as never);
    directoryMock.draft = {mode:"managed",step:2,name:"Cliente sintético",email:"",service:"Outro serviço",when:"Amanhã",problem:"Equipamento não liga há dois dias",city:"",uf:"",neighborhood:""};
    render(<AssistanceFunnel context={portalHelpContext("contato")} onClose={vi.fn()} />);
    const submit = screen.getByRole("button",{name:/Solicitar gestão/});
    expect(screen.queryByRole("textbox",{name:"E-mail para resposta"})).toBeNull();
    expect(submit).toHaveProperty("disabled",true);
    fireEvent.change(screen.getByRole("textbox",{name:/WhatsApp/}),{target:{value:"41999991234"}});
    expect(submit).toHaveProperty("disabled",true);
    fireEvent.click(screen.getByRole("checkbox"));
    expect(submit).toHaveProperty("disabled",false);
    expect(screen.queryByRole("link",{name:/Abrir WhatsApp/})).toBeNull();
    fireEvent.click(submit);
    await waitFor(()=>expect(screen.getByText("Pedido registrado!")).toBeTruthy());
    expect(insert).toHaveBeenCalledTimes(1);
    expect(insert.mock.calls[0]?.[0]).toMatchObject({email:null,whatsapp_e164:"+5541999991234"});
    expect(screen.getByRole("link",{name:/Abrir WhatsApp/})).toBeTruthy();
  });
  it("não abre WhatsApp nem repete a gravação após conflito de protocolo", async () => {
    const insert = vi.fn().mockResolvedValue({error:{code:"23505"}});
    const {supabase} = await import("@/integrations/supabase/client");
    vi.mocked(supabase.from).mockReturnValue({insert} as never);
    directoryMock.draft = {mode:"managed",step:2,name:"Cliente de teste",email:"cliente@example.test",service:"Outro serviço",when:"Amanhã",problem:"Equipamento não liga há dois dias",city:"",uf:"",neighborhood:""};
    render(<AssistanceFunnel context={portalHelpContext("contato")} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("checkbox"));
    const submit = screen.getByRole("button",{name:/Solicitar gestão/});
    fireEvent.click(submit);
    await waitFor(()=>expect(screen.getByRole("alert").textContent).toContain("Este protocolo já existe"));
    expect(submit).toHaveProperty("disabled",true);
    expect(screen.queryByRole("link",{name:/Abrir WhatsApp/})).toBeNull();
    expect(insert).toHaveBeenCalledTimes(1);
  });
  it("retoma a etapa e as edições do mesmo assunto sem reutilizar outro rascunho", async () => {
    const context = portalHelpContext("contato");
    vi.mocked(readAssistanceDraft).mockReturnValueOnce({
      mode: "managed", step: 2, name: "", email: "",
      service: "Redes e Wi-Fi", when: "Amanhã", problem: "Meu problema foi descrito antes de fechar.",
      city: "Curitiba", uf: "PR", neighborhood: "Centro",
    });
    render(<AssistanceFunnel context={context} onClose={vi.fn()} />);
    expect(readAssistanceDraft).toHaveBeenCalledWith("portal-contato-geral");
    await waitFor(() => expect(screen.getByText("Curitiba/PR")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Corrigir região" }));
    expect(screen.queryByRole("combobox", { name: "Estado (UF)" })).toBeNull();
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Localidade" }).getAttribute("data-choice-value")).toBe("4106902"));
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Voltar ao problema" }));
    expect((screen.getByRole("combobox", { name: "Tipo de serviço" }) as HTMLInputElement).value).toBe("Redes e Wi-Fi");
    expect((screen.getByRole("textbox", { name: /Qual problema/i }) as HTMLTextAreaElement).value).toBe("Meu problema foi descrito antes de fechar.");
  });
  it("preserva as edições do pedido contextual de uma especialidade", () => {
    const scope = guideDraftScope("cftv");
    if (!scope) throw new Error("Missing canonical service scope");
    const context = { mode: "managed" as const, service: "CFTV e segurança", guideSlug: "instalacao-cameras", draftScope: scope };
    vi.mocked(readAssistanceDraft).mockReturnValueOnce({
      mode: "managed", step: 2, name: "", email: "", service: "Acesso remoto a câmeras",
      when: "Amanhã", problem: "Grava normalmente mas não funciona no celular.",
      city: "", uf: "", neighborhood: "",
    });
    render(<AssistanceFunnel context={context} onClose={vi.fn()} />);
    expect(readAssistanceDraft).toHaveBeenCalledWith("service-cftv");
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Voltar ao problema" }));
    expect((screen.getByRole("combobox", { name: "Tipo de serviço" }) as HTMLInputElement).value).toBe("Acesso remoto a câmeras");
    expect((screen.getByRole("textbox", { name: /Qual problema/i }) as HTMLTextAreaElement).value).toBe("Grava normalmente mas não funciona no celular.");
  });
  it("não repõe a descrição inicial quando o usuário apagou o texto do rascunho", () => {
    directoryMock.draft = {
      mode: "managed", step: 1, name: "", email: "", service: "Outro serviço",
      when: "Nos próximos dias", problem: "", city: "", uf: "", neighborhood: "",
    };
    render(<AssistanceFunnel context={portalHelpContext("contato")} onClose={vi.fn()} />);
    expect(readAssistanceDraft).toHaveBeenCalledWith("portal-contato-geral");
    expect((screen.getByRole("textbox", { name: /Qual problema/i }) as HTMLTextAreaElement).value).toBe("");
  });
  it("abre privacidade com intenção própria em vez do rascunho geral", () => {
    render(<AssistanceFunnel context={portalHelpContext("contato", "privacidade")} onClose={vi.fn()} />);
    expect(readAssistanceDraft).toHaveBeenCalledWith("portal-contato-privacidade");
    expect((screen.getByRole("textbox", { name: /Qual problema/i }) as HTMLTextAreaElement).value).toContain("privacidade ou meus dados pessoais");
  });
  it("preserva edição e etapa ao reabrir na mesma origem, acima do contexto inicial", async () => {
    directoryMock.draft = {origin: {mode: "direct", service: "Redes e Wi-Fi", city: "Curitiba", uf: "PR"}, mode: "managed", step: 2, name: "", email: "", service: "Formatação de notebooks", when: "Amanhã", problem: "Notebook reinicia durante o trabalho", city: "Florianópolis", uf: "SC", neighborhood: "Centro"};
    render(<AssistanceFunnel context={{mode: "direct", service: "Redes e Wi-Fi", city: "Curitiba", uf: "PR"}} onClose={vi.fn()} />);
    await waitFor(() => expect(screen.getByText("Florianópolis/SC")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Corrigir região" }));
    expect(screen.queryByRole("combobox", {name: "Estado (UF)"})).toBeNull();
    await waitFor(() => expect(screen.getByRole("combobox", {name: "Localidade"}).getAttribute("data-choice-value")).toBe("4205407"));
    fireEvent.click(screen.getByRole("button", {name: "Voltar ao problema"}));
    expect((screen.getByRole("combobox", {name: "Tipo de serviço"}) as HTMLInputElement).value).toBe("Formatação de notebooks");
    expect((screen.getByRole("textbox", {name: /Qual problema/}) as HTMLTextAreaElement).value).toBe("Notebook reinicia durante o trabalho");

  });
  it("encontra serviço ativo sem acentos e confirma pelo teclado, mantendo prazo até nova escolha", () => {
    render(<AssistanceFunnel context={{ mode: "managed" }} onClose={vi.fn()} />);
    const service = screen.getByRole("combobox", { name: "Tipo de serviço" }) as HTMLInputElement;
    fireEvent.change(service, { target: { value: "formatacao notebook" } });
    fireEvent.keyDown(service, { key: "ArrowDown" });
    fireEvent.keyDown(service, { key: "Enter" });
    expect(service.getAttribute("data-choice-value")).toBe("Formatação de notebooks");
    const timing = screen.getByRole("combobox", { name: "Para quando?" }) as HTMLInputElement;
    fireEvent.change(timing, { target: { value: "amanha" } });
    expect(timing.getAttribute("data-choice-value")).toBe("Nos próximos dias");
    fireEvent.keyDown(timing, { key: "Enter" });
    expect(timing.getAttribute("data-choice-value")).toBe("Amanhã");
  });
  it("aguarda o catálogo específico sem exibir slug ou fixar a categoria antes da carga", () => {
    directoryMock.servicesLoading = true;
    const context = {mode:"managed" as const, categorySlug:"computadores", serviceSlug:"formatacao-de-notebooks"};
    const {rerender} = render(<AssistanceFunnel context={context} onClose={vi.fn()} />);
    const service = screen.getByRole("combobox", {name:"Tipo de serviço"}) as HTMLInputElement;
    expect(service.value).toBe("");
    directoryMock.servicesLoading = false;
    rerender(<AssistanceFunnel context={context} onClose={vi.fn()} />);
    expect(service.value).toBe("Formatação de notebooks");
  });
  it("não substitui a escolha manual quando o catálogo termina de carregar", () => {
    directoryMock.servicesLoading = true;
    const context = {mode:"managed" as const, categorySlug:"computadores", serviceSlug:"formatacao-de-notebooks"};
    const {rerender} = render(<AssistanceFunnel context={context} onClose={vi.fn()} />);
    const service = screen.getByRole("combobox", {name:"Tipo de serviço"}) as HTMLInputElement;
    fireEvent.change(service, {target:{value:"Redes e Wi-Fi"}});
    fireEvent.click(screen.getByRole("option", {name:/^Redes e Wi-Fi$/}));
    directoryMock.servicesLoading = false;
    rerender(<AssistanceFunnel context={context} onClose={vi.fn()} />);
    expect(service.value).toBe("Redes e Wi-Fi");
  });
  it("aceita serviço fora do catálogo somente após confirmação explícita", () => {
    render(<AssistanceFunnel context={{ mode: "managed" }} onClose={vi.fn()} />);
    const service = screen.getByRole("combobox", { name: "Tipo de serviço" }) as HTMLInputElement;
    fireEvent.change(service, { target: { value: "Calibração especial" } });
    expect(service.getAttribute("data-choice-value")).toBe("");
    fireEvent.click(screen.getByRole("option", { name: /Usar outro serviço:.*Calibração especial/ }));
    expect(service.getAttribute("data-choice-value")).toBe("Calibração especial");
  });
  it("mantém o serviço específico vindo do perfil selecionado, sem trocá-lo por Outro serviço", () => {
    render(<AssistanceFunnel context={{ mode: "direct", technicianId: "00000000-0000-4000-8000-000000000001", technicianName: "Profissional de teste", service: "Formatação de notebooks" }} onClose={vi.fn()} />);
    const select = screen.getByRole("combobox", { name: "Tipo de serviço" }) as HTMLInputElement;
    expect(select.value).toBe("Formatação de notebooks");
    expect(select.getAttribute("data-choice-value")).toBe("Formatação de notebooks");
    fireEvent.focus(select);
    fireEvent.change(select, { target: { value: "computadores" } });
    expect(select.getAttribute("data-choice-value")).toBe("");
    fireEvent.click(screen.getByRole("option", { name: /^Computadores e notebooks$/ }));
    expect(select.getAttribute("data-choice-value")).toBe("Computadores e notebooks");
  });
  it("pré-seleciona município IBGE e permite corrigir UF e cidade sem texto livre", async () => {
    render(<AssistanceFunnel context={{ mode: "managed", city: "Curitiba", uf: "PR" }} onClose={vi.fn()} />);
    const serviceChoice = screen.getByRole("combobox", { name: "Tipo de serviço" });
    fireEvent.change(serviceChoice, { target: { value: "computadores" } });
    fireEvent.click(screen.getByRole("option", { name: /^Computadores e notebooks$/ }));
    fireEvent.change(screen.getByRole("textbox", { name: /Qual problema/i }), {
      target: { value: "Notebook não conecta à rede sem fio há dois dias" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Continuar/i }));

    await waitFor(() => expect(screen.getByText("Curitiba/PR")).toBeTruthy());
    expect(screen.queryByRole("combobox", {name:"Estado (UF)"})).toBeNull();
    fireEvent.click(screen.getByRole("button", {name:"Corrigir região"}));
    const officialCity = screen.getByRole("combobox", {name:"Localidade"});
    expect(officialCity.getAttribute("data-choice-value")).toBe("4106902");
    expect(screen.queryByRole("combobox",{name:"Estado (UF)"})).toBeNull();
    fireEvent.change(officialCity,{target:{value:"Florianopolis"}});
    await waitFor(() => expect(screen.queryByRole("combobox",{name:"Localidade"})).toBeNull());
    expect(screen.getByText("Florianópolis/SC")).toBeTruthy();
  });

  it("não grava cidade inexistente vinda de sugestão ou contexto externo", async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const { supabase } = await import("@/integrations/supabase/client");
    vi.mocked(supabase.from).mockReturnValue({ insert } as never);
    render(<AssistanceFunnel context={{ mode: "managed", city: "Cidade inventada", uf: "PR" }} onClose={vi.fn()} />);
    const serviceChoice = screen.getByRole("combobox", { name: "Tipo de serviço" });
    fireEvent.change(serviceChoice, { target: { value: "computadores" } });
    fireEvent.click(screen.getByRole("option", { name: /^Computadores e notebooks$/ }));
    fireEvent.change(screen.getByRole("textbox", { name: /Qual problema/i }), {
      target: { value: "Meu notebook não conecta à rede sem fio há dois dias" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Continuar/i }));
    expect(screen.getByText(/Município informado ou sugerido/)).toBeTruthy();
    fireEvent.change(screen.getByRole("textbox", { name: "Seu nome" }), {
      target: { value: "Cliente de teste" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Usar ou adicionar e-mail/ }));
    fireEvent.change(screen.getByRole("textbox", { name: "E-mail para resposta" }), {
      target: { value: "cliente@example.com" },
    });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /Solicitar gestão/ }));
    await waitFor(() => expect(insert).toHaveBeenCalledTimes(1));
    const lead = insert.mock.calls[0]?.[0] as { message: string };
    expect(lead.message).not.toContain("Cidade inventada");
    expect(lead.message).toContain("Localidade aproximada ou informada: PR");
  });

  it("após registrar interesse direto, navega com serviço ativo e município IBGE confirmado", async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const { supabase } = await import("@/integrations/supabase/client");
    vi.mocked(supabase.from).mockReturnValue({ insert } as never);
    render(<AssistanceFunnel context={{
      mode: "direct", service: "Formatação de notebooks", city: "Curitiba", uf: "PR",
    }} onClose={vi.fn()} />);
    fireEvent.change(screen.getByRole("textbox", { name: /Qual problema/i }), {
      target: { value: "Meu notebook reinicia sozinho e preciso de manutenção" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Continuar/i }));
    await waitFor(() => expect(screen.getByText("Curitiba/PR")).toBeTruthy());
    fireEvent.change(screen.getByRole("textbox", { name: "Seu nome" }), {
      target: { value: "Cliente sintético" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Usar ou adicionar e-mail/ }));
    fireEvent.change(screen.getByRole("textbox", { name: "E-mail para resposta" }), {
      target: { value: "cliente-sintetico@example.com" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: /WhatsApp/ }), {target:{value:"(41) 99999-1234"}});
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /Registrar interesse/i }));
    await waitFor(() => expect(screen.getByText("Pedido registrado!")).toBeTruthy());
    expect(insert).toHaveBeenCalledTimes(1);
    expect(insert.mock.calls[0]?.[0].message).toContain("WhatsApp para retorno: +5541999991234");
    expect(insert.mock.calls[0]?.[0].id).toMatch(/^[0-9a-f-]{36}$/);
    expect(screen.getByText(insert.mock.calls[0]?.[0].id)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Ver técnicos na minha região/i }));
    expect(directoryMock.navigate).toHaveBeenCalledWith({
      to: "/tecnicos", search: {
        especialidade: "computadores", servico: "formatacao-de-notebooks",
        cidade: "Curitiba", uf: "PR", bairro: "", regiao: "", prioridade: "regiao",
      },
    });
  });

  it("não propaga cidade não verificada nem serviço sem vínculo ativo para URL", async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const { supabase } = await import("@/integrations/supabase/client");
    vi.mocked(supabase.from).mockReturnValue({ insert } as never);
    render(<AssistanceFunnel context={{
      mode: "direct", service: "Serviço de texto livre", city: "Cidade inventada", uf: "PR",
    }} onClose={vi.fn()} />);
    fireEvent.change(screen.getByRole("textbox", { name: /Qual problema/i }), {
      target: { value: "Preciso instalar um equipamento e verificar sua configuração" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Continuar/i }));
    expect(screen.getByText(/Município informado ou sugerido/)).toBeTruthy();
    fireEvent.change(screen.getByRole("textbox", { name: "Seu nome" }), {
      target: { value: "Cliente sintético" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Usar ou adicionar e-mail/ }));
    fireEvent.change(screen.getByRole("textbox", { name: "E-mail para resposta" }), {
      target: { value: "cliente-sintetico@example.com" },
    });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /Registrar interesse/i }));
    await waitFor(() => expect(screen.getByText("Pedido registrado!")).toBeTruthy());
    const savedLead = insert.mock.calls[0]?.[0] as { message: string };
    expect(savedLead.message).toContain("Serviço: Serviço de texto livre");
    expect(savedLead.message).not.toContain("Cidade inventada");
    fireEvent.click(screen.getByRole("button", { name: /Ver técnicos na minha região/i }));
    expect(directoryMock.navigate).toHaveBeenCalledWith({
      to: "/tecnicos", search: {
        especialidade: "Todas", servico: "",
        cidade: "", uf: "PR", bairro: "", regiao: "", prioridade: "",
      },
    });
  });
});


describe("H3: funil contextual compacto", () => {
  it("aproveita serviço canônico e localidade IBGE, permite edição e move o foco para a etapa", async () => {
    render(<AssistanceFunnel context={{mode:"managed", categorySlug:"computadores", serviceSlug:"formatacao-de-notebooks", city:"Curitiba", uf:"PR", serviceModality:"remote", initialProblem:"Notebook reinicia durante o trabalho"}} onClose={vi.fn()} />);
    expect((screen.getByRole("combobox", {name:"Tipo de serviço"}) as HTMLInputElement).value).toBe("Formatação de notebooks");
    expect(screen.getByText("Suporte remoto")).toBeTruthy();
    expect((screen.getByRole("textbox", {name:/Qual problema/}) as HTMLTextAreaElement).value).toBe("Notebook reinicia durante o trabalho");
    fireEvent.click(screen.getByRole("button", {name:/Continuar/}));
    expect(document.activeElement).toBe(screen.getByRole("heading", {name:/Onde podemos ajudar/}));
    expect(screen.getByText("Curitiba/PR")).toBeTruthy();
    expect(screen.queryByRole("combobox", {name:"Estado (UF)"})).toBeNull();
    fireEvent.click(screen.getByRole("button", {name:"Corrigir região"}));
    expect(screen.queryByRole("combobox", {name:"Estado (UF)"})).toBeNull();
    expect(screen.getByRole("combobox", {name:"Localidade"}).getAttribute("data-choice-value")).toBe("4106902");
    fireEvent.click(screen.getByRole("button", {name:"Ocultar edição"}));
    expect(screen.getByText("Curitiba/PR")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", {name:"Voltar ao problema"}));
    expect(document.activeElement).toBe(screen.getByRole("heading", {name:"O que você precisa?"}));
  });

  it("não preenche serviço inativo ou município sem correspondência oficial", () => {
    render(<AssistanceFunnel context={{mode:"managed", categorySlug:"inexistente", serviceSlug:"inexistente", city:"Cidade inventada", uf:"PR"}} onClose={vi.fn()} />);
    expect((screen.getByRole("combobox", {name:"Tipo de serviço"}) as HTMLInputElement).value).toBe("");
    expect(screen.getByRole("button", {name:/Continuar/})).toHaveProperty("disabled", true);
  });
});

it("não reenvia solicitação inconclusiva reaberta com o mesmo protocolo", async () => {
  const insert = vi.fn();
  const { supabase } = await import("@/integrations/supabase/client");
  vi.mocked(supabase.from).mockReturnValue({insert} as never);
  directoryMock.draft = {mode:"managed",step:2,name:"Cliente sintético",email:"teste@example.test",service:"Outro serviço",when:"Amanhã",problem:"Equipamento não liga há dois dias",city:"",uf:"",neighborhood:"",requestId:"78af4122-a5c7-4f2b-8c32-f88bc7899b00",submissionUncertain:true};
  render(<AssistanceFunnel context={portalHelpContext("contato")} onClose={vi.fn()} />);
  expect(screen.getByRole("alert").textContent).toContain("78af4122-a5c7-4f2b-8c32-f88bc7899b00");
  fireEvent.click(screen.getByRole("checkbox"));
  const submit = screen.getByRole("button",{name:/Solicitar gestão/});
  expect(submit).toHaveProperty("disabled",true);
  fireEvent.click(submit);
  expect(insert).not.toHaveBeenCalled();
  expect(screen.queryByRole("link",{name:/Abrir WhatsApp/})).toBeNull();
});

it("LP4 marks the exact protocol pending before INSERT, and only confirms after acknowledgement", async () => {
  const {supabase} = await import("@/integrations/supabase/client");
  const {saveAssistanceDraft, clearAssistanceDraft, assistanceDraftOrigin} = await import("@/lib/assistance-draft");
  let acknowledge!: (value: {error: null})=>void;
  const pending = new Promise<{error:null}>(resolve => { acknowledge=resolve; });
  const context = {draftScope:"portal-lp4-sintoma" as const,placement:"lp4-console-sintoma",service:"Computadores e notebooks",initialProblem:"Notebook não liga"};
  const protocol="78af4122-a5c7-4f2b-8c32-f88bc7899b00";
  directoryMock.draft={origin:assistanceDraftOrigin(context),mode:"managed",step:2,name:"Cliente sintético",email:"cliente@example.test",service:"Computadores e notebooks",when:"Amanhã",problem:"Notebook não liga",city:"Curitiba",uf:"PR",neighborhood:"",requestId:protocol,attribution:{sourcePath:"/lp4",placement:"lp4-console-sintoma",utmSource:"google"}};
  const insert=vi.fn(()=> {
    expect(saveAssistanceDraft).toHaveBeenLastCalledWith(context.draftScope,expect.objectContaining({requestId:protocol,submissionUncertain:true}));
    return pending;
  });
  vi.mocked(supabase.from).mockReturnValue({insert} as never);
  render(<AssistanceFunnel context={context} onClose={vi.fn()}/>);
  expect(screen.getByText("Revisar pedido · Computadores e notebooks")).toBeInTheDocument();
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button",{name:/Solicitar gestão/}));
  expect(insert).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("Pedido registrado!")).toBeNull();
  expect(screen.queryByRole("link",{name:/Abrir WhatsApp/})).toBeNull();
  expect(clearAssistanceDraft).not.toHaveBeenCalled();
  expect(insert.mock.calls[0]).toBeDefined();
  acknowledge({error:null});
  await waitFor(()=>expect(screen.getByText("Pedido registrado!")).toBeInTheDocument());
  expect(clearAssistanceDraft).toHaveBeenCalledExactlyOnceWith(context.draftScope);
  expect(screen.getByRole("link",{name:/Abrir WhatsApp/})).toBeInTheDocument();
});

it("LP4 preserves the draft and unlocks after a definitive rejection without implying success", async () => {
  const {supabase} = await import("@/integrations/supabase/client");
  const {saveAssistanceDraft,clearAssistanceDraft,assistanceDraftOrigin} = await import("@/lib/assistance-draft");
  const context={draftScope:"portal-lp4-geral" as const,placement:"lp4-console-busca",service:"Computadores e notebooks"};
  directoryMock.draft={origin:assistanceDraftOrigin(context),mode:"managed",step:2,name:"Cliente sintético",email:"cliente@example.test",service:"Computadores e notebooks",when:"Amanhã",problem:"Equipamento não liga há dois dias",city:"Curitiba",uf:"PR",neighborhood:"",requestId:"78af4122-a5c7-4f2b-8c32-f88bc7899b00"};
  const insert=vi.fn().mockResolvedValue({error:{code:"23514"}});
  vi.mocked(supabase.from).mockReturnValue({insert} as never);
  render(<AssistanceFunnel context={context} onClose={vi.fn()}/>);
  fireEvent.click(screen.getByRole("checkbox"));
  const submit=screen.getByRole("button",{name:/Solicitar gestão/});
  fireEvent.click(submit);
  await waitFor(()=>expect(screen.getByRole("alert")).toHaveTextContent("Não conseguimos registrar"));
  expect(saveAssistanceDraft).toHaveBeenLastCalledWith(context.draftScope,expect.objectContaining({requestId:directoryMock.draft.requestId,submissionUncertain:false}));
  expect(clearAssistanceDraft).not.toHaveBeenCalled();
  expect(submit).toBeEnabled();
  expect(screen.queryByRole("link",{name:/Abrir WhatsApp/})).toBeNull();
});

it("late LP4 acknowledgement cannot delete a different draft after the original intake closes", async () => {
  const {supabase} = await import("@/integrations/supabase/client");
  const {clearAssistanceDraft,assistanceDraftOrigin} = await import("@/lib/assistance-draft");
  let acknowledge!: (value:{error:null})=>void;
  const insert=vi.fn(()=>new Promise<{error:null}>(resolve=>{acknowledge=resolve;}));
  vi.mocked(supabase.from).mockReturnValue({insert} as never);
  const context={draftScope:"portal-lp4-geral" as const,service:"Computadores e notebooks"};
  directoryMock.draft={origin:assistanceDraftOrigin(context),mode:"managed",step:2,name:"Cliente sintético",email:"cliente@example.test",service:"Computadores e notebooks",when:"Amanhã",problem:"Equipamento não liga há dois dias",city:"Curitiba",uf:"PR",neighborhood:"",requestId:"78af4122-a5c7-4f2b-8c32-f88bc7899b00"};
  const {unmount}=render(<AssistanceFunnel context={context} onClose={vi.fn()}/>);
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button",{name:/Solicitar gestão/}));
  unmount();
  directoryMock.draft={...directoryMock.draft,requestId:"11111111-2222-3333-4444-555555555555"};
  acknowledge({error:null});
  await new Promise(resolve=>setTimeout(resolve,0));
  expect(clearAssistanceDraft).not.toHaveBeenCalled();
});

const portalIntakes: { label: string; context: import("@/lib/free-search-help").FreeHelpContext }[] = [
  { label: "home", context: portalHelpContext("home") },
  { label: "contato", context: portalHelpContext("contato") },
  { label: "categoria", context: { mode: "managed" as const, draftScope: "service-computadores" as const, service: "Computadores e notebooks" } },
  { label: "perfil", context: { mode: "managed" as const, technicianId: "11111111-2222-3333-4444-555555555555" } },
  { label: "busca contextual", context: { mode: "managed" as const, city: "Curitiba", uf: "PR" } },
];

it.each(portalIntakes)("$label: impede novo envio enquanto o protocolo aguarda confirmação, inclusive ao reabrir", async ({context}) => {
  const {supabase} = await import("@/integrations/supabase/client");
  const {saveAssistanceDraft,clearAssistanceDraft,assistanceDraftOrigin} = await import("@/lib/assistance-draft");
  const scope = context.draftScope ?? context.technicianId;
  const protocol = "78af4122-a5c7-4f2b-8c32-f88bc7899b00";
  directoryMock.draft = {origin:assistanceDraftOrigin(context),mode:"managed",step:2,name:"Cliente sintético",email:"cliente@example.test",service:"Computadores e notebooks",when:"Amanhã",problem:"Equipamento não liga há dois dias",city:"Curitiba",uf:"PR",neighborhood:"",requestId:protocol};
  let acknowledge!: (value:{error:null})=>void;
  const insert = vi.fn(() => {
    expect(saveAssistanceDraft).toHaveBeenLastCalledWith(scope,expect.objectContaining({requestId:protocol,submissionUncertain:true}));
    directoryMock.draft = vi.mocked(saveAssistanceDraft).mock.calls.at(-1)![1];
    return new Promise<{error:null}>(resolve=>{acknowledge=resolve;});
  });
  vi.mocked(supabase.from).mockReturnValue({insert} as never);
  const first = render(<AssistanceFunnel context={context} onClose={vi.fn()}/>);
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button",{name:/Solicitar gestão/}));
  expect(insert).toHaveBeenCalledTimes(1);
  first.unmount();
  render(<AssistanceFunnel context={context} onClose={vi.fn()}/>);
  expect(screen.getByRole("alert")).toHaveTextContent(protocol);
  fireEvent.click(screen.getByRole("checkbox"));
  const submit = screen.getByRole("button",{name:/Solicitar gestão/});
  expect(submit).toBeDisabled();
  fireEvent.click(submit);
  expect(insert).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("link",{name:/Abrir WhatsApp/})).toBeNull();
  acknowledge({error:null});
  await waitFor(()=>expect(clearAssistanceDraft).toHaveBeenCalledExactlyOnceWith(scope));
});

it("portal real: desbloqueia tentativa rejeitada definitivamente, preservando o protocolo", async () => {
  const {supabase} = await import("@/integrations/supabase/client");
  const {saveAssistanceDraft,clearAssistanceDraft,assistanceDraftOrigin} = await import("@/lib/assistance-draft");
  const context = portalHelpContext("home");
  const protocol = "78af4122-a5c7-4f2b-8c32-f88bc7899b00";
  directoryMock.draft={origin:assistanceDraftOrigin(context),mode:"managed",step:2,name:"Cliente sintético",email:"cliente@example.test",service:"Outro serviço",when:"Amanhã",problem:"Equipamento não liga há dois dias",city:"Curitiba",uf:"PR",neighborhood:"",requestId:protocol};
  const insert = vi.fn().mockResolvedValue({error:{code:"23514"}});
  vi.mocked(supabase.from).mockReturnValue({insert} as never);
  render(<AssistanceFunnel context={context} onClose={vi.fn()}/>);
  fireEvent.click(screen.getByRole("checkbox"));
  const submit=screen.getByRole("button",{name:/Solicitar gestão/});
  fireEvent.click(submit);
  await waitFor(()=>expect(screen.getByRole("alert")).toHaveTextContent("Não conseguimos registrar"));
  expect(saveAssistanceDraft).toHaveBeenLastCalledWith(context.draftScope,expect.objectContaining({requestId:protocol,submissionUncertain:false}));
  expect(clearAssistanceDraft).not.toHaveBeenCalled();
  expect(submit).toBeEnabled();
});

it("portal real: retorno tardio não remove um novo rascunho no mesmo escopo", async () => {
  const {supabase} = await import("@/integrations/supabase/client");
  const {clearAssistanceDraft,assistanceDraftOrigin} = await import("@/lib/assistance-draft");
  const context=portalHelpContext("contato");
  let acknowledge!: (value:{error:null})=>void;
  vi.mocked(supabase.from).mockReturnValue({insert:vi.fn(()=>new Promise<{error:null}>(resolve=>{acknowledge=resolve;}))} as never);
  directoryMock.draft={origin:assistanceDraftOrigin(context),mode:"managed",step:2,name:"Cliente sintético",email:"cliente@example.test",service:"Outro serviço",when:"Amanhã",problem:"Equipamento não liga há dois dias",city:"Curitiba",uf:"PR",neighborhood:"",requestId:"78af4122-a5c7-4f2b-8c32-f88bc7899b00"};
  const {unmount}=render(<AssistanceFunnel context={context} onClose={vi.fn()}/>);
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button",{name:/Solicitar gestão/}));
  unmount();
  directoryMock.draft={...directoryMock.draft,requestId:"11111111-2222-3333-4444-555555555555"};
  acknowledge({error:null});
  await new Promise(resolve=>setTimeout(resolve,0));
  expect(clearAssistanceDraft).not.toHaveBeenCalled();
});

const preparedHomeContext = {
  mode: "managed" as const, service: "Computadores e notebooks", draftScope: "portal-home-sintoma" as const,
  triagePrepared: true, initialProblem: "Meu notebook não liga desde ontem.",
};
function authorizePreparedHome() {
  fireEvent.change(screen.getByRole("textbox", {name:/Seu nome/}), {target:{value:"Cliente sintético"}});
  fireEvent.change(screen.getByRole("textbox", {name:/WhatsApp/}), {target:{value:"41999991234"}});
  const submit = screen.getByRole("button",{name:"Continuar pelo WhatsApp"});
  expect(submit).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox"));
  expect(submit).toBeEnabled();
  return submit;
}

it("Home preparada: uma única ação registra antes do handoff; sem navegação durante INSERT", async () => {
  const {supabase} = await import("@/integrations/supabase/client");
  let ack!: (value:{error:null})=>void;
  const insert = vi.fn((_lead:unknown)=>new Promise<{error:null}>(resolve=>{ack=resolve;}));
  vi.mocked(supabase.from).mockReturnValue({insert} as never);
  render(<AssistanceFunnel context={preparedHomeContext} onClose={vi.fn()}/>);
  const submit = authorizePreparedHome();
  expect(screen.getByText(/abriremos nesta aba o WhatsApp/)).toBeInTheDocument();
  fireEvent.click(submit);
  fireEvent.click(submit);
  expect(insert).toHaveBeenCalledTimes(1);
  expect(directoryMock.openSavedLeadWhatsApp).not.toHaveBeenCalled();
  expect(screen.getByRole("checkbox")).toBeDisabled();
  expect(screen.queryByText("Pedido registrado!")).toBeNull();
  ack({error:null});
  await waitFor(()=>expect(directoryMock.openSavedLeadWhatsApp).toHaveBeenCalledExactlyOnceWith(insert.mock.calls[0]![0]));
  expect(screen.getByText("Pedido registrado!")).toBeInTheDocument();
  expect(screen.getByRole("link",{name:/Abrir WhatsApp/})).toBeInTheDocument();
});

it.each(["23505","23514","NETWORK"])("Home preparada: não navega após erro %s", async code => {
  const {supabase} = await import("@/integrations/supabase/client");
  const insert=vi.fn().mockResolvedValue({error:{code}});
  vi.mocked(supabase.from).mockReturnValue({insert} as never);
  render(<AssistanceFunnel context={preparedHomeContext} onClose={vi.fn()}/>);
  fireEvent.click(authorizePreparedHome());
  await waitFor(()=>expect(screen.getByRole("alert")).toBeInTheDocument());
  expect(directoryMock.openSavedLeadWhatsApp).not.toHaveBeenCalled();
  expect(screen.queryByRole("link",{name:/Abrir WhatsApp/})).toBeNull();
  expect(insert).toHaveBeenCalledTimes(1);
});

it("Home preparada: falha no handoff mantém o recibo aprovado e o link, não repete INSERT", async () => {
  const {supabase} = await import("@/integrations/supabase/client");
  const insert=vi.fn().mockResolvedValue({error:null});
  directoryMock.openSavedLeadWhatsApp.mockImplementation(()=>{throw new Error("navigation blocked");});
  vi.mocked(supabase.from).mockReturnValue({insert} as never);
  render(<AssistanceFunnel context={preparedHomeContext} onClose={vi.fn()}/>);
  fireEvent.click(authorizePreparedHome());
  await waitFor(()=>expect(screen.getByText("Pedido registrado!")).toBeInTheDocument());
  expect(directoryMock.openSavedLeadWhatsApp).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("link",{name:/Abrir WhatsApp/})).toBeInTheDocument();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(insert).toHaveBeenCalledTimes(1);
});

it("Home preparada: confirmação tardia depois de fechar não inicia navegação externa", async () => {
  const {supabase} = await import("@/integrations/supabase/client");
  let ack!: (value:{error:null})=>void;
  vi.mocked(supabase.from).mockReturnValue({insert:vi.fn(()=>new Promise<{error:null}>(resolve=>{ack=resolve;}))} as never);
  const view=render(<AssistanceFunnel context={preparedHomeContext} onClose={vi.fn()}/>);
  fireEvent.click(authorizePreparedHome());
  view.unmount();
  ack({error:null});
  await new Promise(resolve=>setTimeout(resolve,0));
  expect(directoryMock.openSavedLeadWhatsApp).not.toHaveBeenCalled();
});

it("entradas preparadas fora da Home mantêm confirmação e link manual", async () => {
  const {supabase} = await import("@/integrations/supabase/client");
  const insert=vi.fn().mockResolvedValue({error:null});
  vi.mocked(supabase.from).mockReturnValue({insert} as never);
  render(<AssistanceFunnel context={{...preparedHomeContext,draftScope:"portal-lp4-sintoma"}} onClose={vi.fn()}/>);
  fireEvent.change(screen.getByRole("textbox",{name:/Seu nome/}),{target:{value:"Cliente sintético"}});
  fireEvent.change(screen.getByRole("textbox",{name:/WhatsApp/}),{target:{value:"41999991234"}});
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button",{name:"Registrar pedido"}));
  await waitFor(()=>expect(screen.getByText("Pedido registrado!")).toBeInTheDocument());
  expect(directoryMock.openSavedLeadWhatsApp).not.toHaveBeenCalled();
  expect(screen.getByRole("link",{name:/Abrir WhatsApp/})).toBeInTheDocument();
});
