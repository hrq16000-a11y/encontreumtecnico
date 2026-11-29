import { beforeEach, describe, expect, it } from "vitest";
import { guideDraftScope, portalHelpContext } from "./free-search-help";
import { assistanceDraftOrigin, matchingAssistanceDraft, clearAssistanceDraft, readAssistanceDraft, saveAssistanceDraft, type AssistanceDraft } from "./assistance-draft";

beforeEach(() => window.sessionStorage.clear());

const draft: AssistanceDraft = {
  mode: "managed", step: 2, name: "Cliente", email: "cliente@example.com",
  service: "Wi-Fi", when: "Amanhã", problem: "Sem conexão no notebook",
  city: "Curitiba", uf: "PR", neighborhood: "Centro",
};

describe("unsent assistance wizard survives navigation and mobile reload", () => {
  it("keeps incomplete text and step only in the same tab", () => {
    expect(saveAssistanceDraft(undefined, draft, sessionStorage, 100000)).toBe(true);
    expect(readAssistanceDraft(undefined, sessionStorage, 100000)).toEqual(draft);
  });
  it("does not mix contexts of two different technician profiles", () => {
    const id = "b190db33-86e1-4cf4-b916-a1f4eac56720";
    saveAssistanceDraft(id, { ...draft, mode: "direct" }, sessionStorage);
    expect(readAssistanceDraft(undefined, sessionStorage)).toBeNull();
    expect(readAssistanceDraft(id, sessionStorage)?.mode).toBe("direct");
    clearAssistanceDraft(id, sessionStorage);
    expect(readAssistanceDraft(id, sessionStorage)).toBeNull();
  });
  it("isolates help intents without exposing customer text in the storage key", () => {
    const generic = portalHelpContext("contato");
    const privacy = portalHelpContext("contato", "privacidade");
    const home = portalHelpContext("home");
    saveAssistanceDraft(generic.draftScope, draft, sessionStorage);
    expect(readAssistanceDraft(privacy.draftScope, sessionStorage)).toBeNull();
    expect(readAssistanceDraft(home.draftScope, sessionStorage)).toBeNull();
    expect(readAssistanceDraft(undefined, sessionStorage)).toBeNull();
    saveAssistanceDraft(privacy.draftScope, { ...draft, problem: "Quero corrigir meus dados." }, sessionStorage);
    expect(readAssistanceDraft(generic.draftScope, sessionStorage)?.problem).toBe(draft.problem);
    expect(readAssistanceDraft(privacy.draftScope, sessionStorage)?.problem).toBe("Quero corrigir meus dados.");
    clearAssistanceDraft(privacy.draftScope, sessionStorage);
    expect(readAssistanceDraft(privacy.draftScope, sessionStorage)).toBeNull();
    expect(readAssistanceDraft(generic.draftScope, sessionStorage)).toEqual(draft);
  });
  it("isolates the experimental LP4 draft from official Home, contact and generic drafts", () => {
    saveAssistanceDraft("portal-lp4-geral", draft, sessionStorage);
    expect(readAssistanceDraft("portal-lp4-geral", sessionStorage)).toEqual(draft);
    expect(readAssistanceDraft("portal-lp4-sintoma", sessionStorage)).toBeNull();
    saveAssistanceDraft("portal-lp4-sintoma", { ...draft, problem: "Notebook não liga" }, sessionStorage);
    expect(readAssistanceDraft("portal-lp4-sintoma", sessionStorage)?.problem).toBe("Notebook não liga");
    expect(readAssistanceDraft("portal-lp4-geral", sessionStorage)).toEqual(draft);
    expect(readAssistanceDraft("portal-home-geral", sessionStorage)).toBeNull();
    expect(readAssistanceDraft("portal-contato-geral", sessionStorage)).toBeNull();
    expect(readAssistanceDraft(undefined, sessionStorage)).toBeNull();
  });
  it("keeps service-category drafts apart and shares the same category across guides", () => {
    const cftv = guideDraftScope("cftv");
    const redes = guideDraftScope("redes");
    expect(cftv).toBe("service-cftv");
    expect(redes).toBe("service-redes");
    expect(guideDraftScope("unknown")).toBeUndefined();
    expect(guideDraftScope("cftv@example.com")).toBeUndefined();
    saveAssistanceDraft(cftv, draft, sessionStorage);
    expect(readAssistanceDraft(redes, sessionStorage)).toBeNull();
    expect(readAssistanceDraft(undefined, sessionStorage)).toBeNull();
    expect(readAssistanceDraft(guideDraftScope("cftv"), sessionStorage)).toEqual(draft);
    clearAssistanceDraft(guideDraftScope("cftv"), sessionStorage);
    expect(readAssistanceDraft(cftv, sessionStorage)).toBeNull();
  });
  it("expires and never persists payment credentials or explicit consent", () => {
    saveAssistanceDraft(undefined, draft, sessionStorage, 100000);
    const raw = sessionStorage.getItem("eut-assistance-unsent-v1:general") ?? "";
    expect(raw).not.toMatch(/password|token|card_number|consent/i);
    expect(readAssistanceDraft(undefined, sessionStorage, 100000 + 46 * 60 * 1000)).toBeNull();
  });
});

describe("contextual draft isolation", () => {
  it("rejects a legacy generic draft when a new problem or municipality is supplied", () => {
    expect(matchingAssistanceDraft(draft, { initialProblem: "Impressora não imprime" })).toBeNull();
    expect(matchingAssistanceDraft(draft, { city: "Londrina", uf: "PR" })).toBeNull();
    expect(matchingAssistanceDraft(draft, {})).toEqual(draft);
  });
  it("preserves visitor edits when reopening the same intent, but not a different intent", () => {
    const context = { initialProblem: "Wi-Fi lento", city: "Curitiba", uf: "PR" };
    const edited = { ...draft, origin: assistanceDraftOrigin(context) };
    saveAssistanceDraft(undefined, edited, sessionStorage);
    const restored = readAssistanceDraft(undefined, sessionStorage);
    expect(matchingAssistanceDraft(restored, context)?.problem).toBe(draft.problem);
    expect(matchingAssistanceDraft(restored, { ...context, city: "Londrina" })).toBeNull();
    expect(matchingAssistanceDraft(restored, { ...context, initialProblem: "Outro problema" })).toBeNull();
  });
});

it("retém protocolo de gravação incerta e atribuição sanitizada na mesma aba", () => {
  const attempt = {...draft, requestId:"78af4122-a5c7-4f2b-8c32-f88bc7899b00",submissionUncertain:true,attribution:{sourcePath:"/tecnicos",placement:"directory-empty",utmSource:"google",utmCampaign:"eut-cftv"}};
  expect(saveAssistanceDraft(undefined,attempt,sessionStorage)).toBe(true);
  expect(readAssistanceDraft(undefined,sessionStorage)).toEqual(attempt);
});
