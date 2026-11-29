import { afterEach, describe, expect, it, vi } from "vitest";
import { trackDiscoveryEvent } from "./discovery-analytics";

afterEach(() => vi.unstubAllGlobals());
function browser(consent: string | null, track = vi.fn()) {
  vi.stubGlobal("window", { localStorage: { getItem: () => consent }, __lovableEvents: { track } });
  return track;
}
describe("discovery analytics", () => {
  it("fails closed without analytics consent", () => {
    for (const consent of [null, "bad json", '{"analytics":false}']) {
      const track = browser(consent);
      trackDiscoveryEvent("contact_funnel_opened");
      expect(track).not.toHaveBeenCalled();
    }
  });
  it("forwards only bounded known properties, never description or identifiers", () => {
    const track = browser('{"analytics":true}');
    const payload = { step: 2, has_city: true, name: "Pessoa", email: "x@example.test", problem: "private", technician_id: "secret" };
    trackDiscoveryEvent("contact_funnel_step_completed", payload);
    expect(track).toHaveBeenCalledExactlyOnceWith("project.contact_funnel_step_completed", { step: 2 });
  });
  it("distinguishes a click from a confirmed record, without data", () => {
    const track = browser('{"analytics":true}');
    trackDiscoveryEvent("request_created", { record_kind: "contact_message" });
    trackDiscoveryEvent("whatsapp_clicked", { record_kind: "contact_message" });
    expect(track.mock.calls).toEqual([["project.request_created",{record_kind:"contact_message"}],["project.whatsapp_clicked",{record_kind:"contact_message"}]]);
  });
  it("emite apenas o código permitido da modalidade com consentimento", () => {
    const track = browser('{"analytics":true}');
    const payload = { modality: "remote" as const, problem: "privado" };
    trackDiscoveryEvent("service_modality_selected", payload);
    expect(track).toHaveBeenCalledExactlyOnceWith("project.service_modality_selected", {modality:"remote"});
  });
  it("does not interrupt service on storage or analytics errors", () => {
    const track = vi.fn(() => { throw Error("offline"); });
    browser('{"analytics":true}', track);
    expect(() => trackDiscoveryEvent("triage_started")).not.toThrow();
    vi.stubGlobal("window", { get localStorage() { throw Error("disabled"); } });
    expect(() => trackDiscoveryEvent("triage_started")).not.toThrow();
  });
});
