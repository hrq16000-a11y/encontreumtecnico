import { describe, expect, it } from "vitest";
import { buildSharedTriageReview } from "./shared-triage-review";
const yes = <const T>(value: T) => ({ value, confirmed: true });
const no = <const T>(value: T) => ({ value, confirmed: false });
const place = { city: "Curitiba", uf: "PR", ibgeId: 4106902 };
const draft = { service: yes("Redes"), problem: yes("Instalar dois pontos"), when: yes("Amanhã") };

describe("contrato compartilhado de revisão EUT", () => {
  it("reaproveita serviço, prazo e localização confirmada no presencial", () => {
    const result = buildSharedTriageReview({ ...draft, modality: yes("onsite"), location: yes(place), neighborhood: yes("Batel") });
    expect(result.missing).toEqual([]);
    expect(result.answers).toMatchObject({ modality: yes("presencial"), city: yes("Curitiba"), neighborhood: yes("Batel") });
    expect(result.location).toEqual({ uf: "PR", ibgeId: 4106902 });
    expect(result.reviewRequired).toBe(true);
  });
  it("retirada e entrega exige localidade; remoto e bancada não pedem endereço", () => {
    expect(buildSharedTriageReview({ ...draft, modality: yes("pickup_delivery") }).missing).toEqual(["city", "neighborhood"]);
    for (const modality of ["remote", "bench"] as const) {
      const r = buildSharedTriageReview({ ...draft, modality: yes(modality), location: yes(place) });
      expect(r.missing).toEqual([]);
      expect(r.answers).not.toHaveProperty("city");
      expect(r.location).toBeUndefined();
    }
  });
  it("não confirma sugestões, modalidade híbrida ou prazo genérico por conta própria", () => {
    expect(buildSharedTriageReview({ ...draft, modality: no("onsite") }).missing).toEqual(["modality"]);
    expect(buildSharedTriageReview({ ...draft, modality: yes("hybrid"), when: yes("A combinar") }).missing).toEqual(["urgency", "modality"]);
    expect(buildSharedTriageReview({ ...draft, modality: yes("onsite"), location: no(place), neighborhood: yes("Batel") }).missing).toEqual(["city", "neighborhood"]);
  });
  it("omite contatos do relato local e não projeta valores fora do contrato", () => {
    const input = { ...draft, problem: yes("Dois pontos. E-mail: teste@example.com. senha: segredo123"), modality: yes("remote" as const), contact: "do not include" };
    const r = buildSharedTriageReview(input);
    const json = JSON.stringify(r);
    expect(json).not.toMatch(/teste@example\.com|segredo123|do not include/);
  });
});
