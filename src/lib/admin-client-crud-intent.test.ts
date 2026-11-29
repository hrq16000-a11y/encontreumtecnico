import { describe, expect, it } from "vitest";
import { prepareAdminClientIntent, type ClientDraft, type ClientState } from "./admin-client-crud-intent";

const recordId = "00000000-0000-4000-8000-000000000001";
const requestId = "00000000-0000-4000-8000-000000000002";
const reason = "Cadastro administrativo revisado";
const cities = [{ id: 4106902, name: "Curitiba", uf: "PR" }];
const create: Extract<ClientDraft, { action: "create" }> = {
  action: "create",
  requestId,
  reason,
  fields: { name: "Cliente de Teste", cityId: null, phone: { kind: "keep" }, email: { kind: "keep" } },
};
const current: ClientState = {
  recordId, revision: 3, active: true, archived: false, contactRestricted: false, accountRestricted: false,
};
const update: Extract<ClientDraft, { action: "update" }> = {
  ...create, action: "update", recordId, expectedRevision: current.revision,
};
const change = (action: "suspend" | "reactivate" | "archive" | "restore") =>
  ({ action, recordId, requestId, reason, expectedRevision: current.revision }) as const;

describe("A1: preparação local de ficha administrativa de cliente sem Auth", () => {
  it("aceita ficha sem telefone, e-mail, cidade, conta ou consentimento", () => {
    expect(prepareAdminClientIntent(create, cities, null)).toMatchObject({
      ok: true, value: {
        kind: "preview_only", recordId: null, role: "cliente", expectedRevision: null,
        fields: { cityId: null, phone: { kind: "keep" }, email: { kind: "keep" } },
        auditPreview: { createsAccount: false, grantsConsent: false, preservesRestrictions: true },
      },
    });
  });
  it("normaliza contatos explícitos, mantém cidade desconhecida, não vaza dados na prévia de auditoria", () => {
    const result = prepareAdminClientIntent({
      ...create, fields: {
        ...create.fields, phone: { kind: "replace", value: "(41) 99999-0001" },
        email: { kind: "replace", value: "  CLIENTE@example.invalid " },
      },
    }, cities, null);
    expect(result).toMatchObject({ ok: true, value: {
      fields: { cityId: null, phone: { value: "+5541999990001" }, email: { value: "cliente@example.invalid" } },
    } });
    if (!result.ok) throw new Error("Expected valid intent");
    expect(JSON.stringify(result.value.auditPreview)).not.toMatch(/9999|example.invalid|Cliente de Teste/);
  });
  it("aceita município exclusivamente por identidade IBGE fornecida", () => {
    expect(prepareAdminClientIntent({ ...create, fields: { ...create.fields, cityId: 4106902 } }, cities, null).ok).toBe(true);
    expect(prepareAdminClientIntent({ ...create, fields: { ...create.fields, cityId: 41 } }, cities, null).ok).toBe(false);
  });
  it("não transforma cadastro em sobrescrita de ficha", () => {
    expect(prepareAdminClientIntent(create, cities, current).ok).toBe(false);
  });
  it("não aceita identificador de comando nulo ou inválido", () => {
    expect(prepareAdminClientIntent({ ...create, requestId: "00000000-0000-0000-0000-000000000000" }, cities, null).ok).toBe(false);
    expect(prepareAdminClientIntent({ ...create, requestId: "nome" }, cities, null).ok).toBe(false);
  });
  it("recusa justificativa com dados de contato, URL ou tamanho inválido", () => {
    for (const value of ["abc", "Contato cliente@example.invalid", "Ligar no (41) 99999-0001", "Ver https://example.invalid"]) {
      expect(prepareAdminClientIntent({ ...create, reason: value }, cities, null).ok).toBe(false);
    }
  });
  it("recusa contatos/formato inválido, inclusive telefone com letras e remoção na criação", () => {
    for (const phone of [{ kind: "remove" }, { kind: "replace", value: "abc41 99999-0001" }, { kind: "replace", value: "41" }] as const)
      expect(prepareAdminClientIntent({ ...create, fields: { ...create.fields, phone } }, cities, null).ok).toBe(false);
    expect(prepareAdminClientIntent({
      ...create, fields: { ...create.fields, email: { kind: "replace", value: "sem-arroba" } },
    }, cities, null).ok).toBe(false);
  });
  it("recusa nomes contendo dados privados", () => {
    expect(prepareAdminClientIntent({
      ...create, fields: { ...create.fields, name: "cliente@example.invalid" },
    }, cities, null).ok).toBe(false);
  });
  it("exige UUID e revisão exatos para editar fichas", () => {
    expect(prepareAdminClientIntent(update, cities, current).ok).toBe(true);
    expect(prepareAdminClientIntent({ ...update, recordId: requestId }, cities, current).ok).toBe(false);
    expect(prepareAdminClientIntent({ ...update, expectedRevision: 2 }, cities, current).ok).toBe(false);
    expect(prepareAdminClientIntent(update, cities, null).ok).toBe(false);
  });
  it("contato restrito não pode ser removido ou trocado; edição de nome permanece possível", () => {
    const restricted = { ...current, contactRestricted: true };
    expect(prepareAdminClientIntent(update, cities, restricted).ok).toBe(true);
    expect(prepareAdminClientIntent({
      ...update, fields: { ...update.fields, phone: { kind: "remove" } },
    }, cities, restricted).ok).toBe(false);
    expect(prepareAdminClientIntent({
      ...update, fields: { ...update.fields, phone: { kind: "replace", value: "(41) 99999-0001" } },
    }, cities, restricted).ok).toBe(false);
    expect(prepareAdminClientIntent({
      ...update, fields: { ...update.fields, email: { kind: "replace", value: "cliente@example.invalid" } },
    }, cities, restricted).ok).toBe(false);
  });
  it("arquivamento e restauração não liberam restrição ou conta", () => {
    const archived = { ...current, archived: true, active: false, contactRestricted: true, accountRestricted: true };
    expect(prepareAdminClientIntent(change("archive"), cities, current).ok).toBe(true);
    expect(prepareAdminClientIntent(update, cities, archived).ok).toBe(false);
    expect(prepareAdminClientIntent(change("restore"), cities, current).ok).toBe(false);
    expect(prepareAdminClientIntent(change("restore"), cities, archived)).toMatchObject({
      ok: true, value: { kind: "preview_only", auditPreview: { preservesRestrictions: true, createsAccount: false, grantsConsent: false } },
    });
  });
  it("impede comandos redundantes e reativação que contorne restrições", () => {
    const suspended = { ...current, active: false };
    expect(prepareAdminClientIntent(change("suspend"), cities, current).ok).toBe(true);
    expect(prepareAdminClientIntent(change("suspend"), cities, suspended).ok).toBe(false);
    expect(prepareAdminClientIntent(change("reactivate"), cities, current).ok).toBe(false);
    expect(prepareAdminClientIntent(change("reactivate"), cities, suspended).ok).toBe(true);
    expect(prepareAdminClientIntent(change("reactivate"), cities, { ...suspended, accountRestricted: true }).ok).toBe(false);
    expect(prepareAdminClientIntent(change("reactivate"), cities, { ...suspended, contactRestricted: true }).ok).toBe(false);
  });
});
