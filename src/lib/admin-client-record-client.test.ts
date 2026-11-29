import { describe, it, expect, vi } from "vitest";
import { prepareAdminClientIntent } from "./admin-client-crud-intent";
import {
  canCreateClientRecord, executeClientCommand, linkedClientRecord, manualClientId, parseClientRecord,
  readClientRecord, type PendingClientCommand,
} from "./admin-client-record-client";

const id = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const key = "client-record:" + id;
const requestId = "33333333-3333-4333-8333-333333333333";
const city = { id: 4106902, name: "Curitiba", uf: "PR" };
const syntheticRecord = {
  record_id: id, record_key: key, role: "cliente", origin: "manual", auth_user_id: null,
  revision: 1, name: "Cliente sintético", city_ibge_id: city.id, city: city.name, uf: city.uf,
  phone: "+5541999990000", email: "cliente@example.test", admin_active: true, archived: false,
  contact_restricted: false,
};
const receipt = { record_id: id, record_key: key, revision: 1, admin_active: true, archived: false, created: true, idempotent: false };
const fields = { name: syntheticRecord.name, cityId: city.id,
  phone: { kind: "replace" as const, value: "(41) 99999-0000" },
  email: { kind: "replace" as const, value: "Cliente@example.test" } };
const ok = (data: unknown) => ({ data, error: null });
const error = (code: string) => ({ data: null, error: { code, message: "private error never surfaced" } });

function create(): PendingClientCommand {
  const intent = prepareAdminClientIntent({ requestId, action: "create", fields, reason: "Cadastro solicitado" }, [city], null);
  if (!intent.ok) throw new Error(intent.issues.join("; "));
  return { intent: intent.value, before: null };
}

describe("A1.4 contrato do editor de clientes", () => {
  it("só admite a identidade manual exata, nunca vincula conta ou homônimo", () => {
    const listRow = { user_key: key, record_key: key, roles: ["cliente"], origin: "manual", revision: 1, auth_user_id: null };
    expect(manualClientId(listRow)).toBe(id);
    for (const row of [
      { ...listRow, user_key: "client-record:" + other },
      { ...listRow, origin: "wordpress" }, { ...listRow, revision: 0 },
      { ...listRow, auth_user_id: other }, { ...listRow, roles: ["cliente", "admin"] },
      { ...listRow, record_key: "registry:" + id }, null,
    ]) expect(manualClientId(row)).toBeNull();
    expect(parseClientRecord(syntheticRecord, other)).toBeNull();
    expect(parseClientRecord({ ...syntheticRecord, archived: true }, id)).toBeNull();
    expect(parseClientRecord({ ...syntheticRecord, city_ibge_id: null }, id)).toBeNull();
  });
  it("prova a leitura do RPC sem criação: só aceita P0002", async () => {
    const rpc = vi.fn().mockResolvedValueOnce(error("P0002")).mockResolvedValueOnce(error("42501"))
      .mockResolvedValueOnce(error("42883")).mockRejectedValueOnce(new Error("offline"));
    expect(await canCreateClientRecord(rpc)).toBe(true);
    expect(await canCreateClientRecord(rpc)).toBe(false);
    expect(await canCreateClientRecord(rpc)).toBe(false);
    expect(await canCreateClientRecord(rpc)).toBe(false);
    expect(rpc.mock.calls.every(([name, args]) => name === "eut_admin_client_record_get" &&
      args._record_id === "00000000-0000-0000-0000-000000000000")).toBe(true);
    expect(await readClientRecord(rpc, "not-an-id")).toBeNull();
    expect(rpc).toHaveBeenCalledTimes(4);
  });
  it("confirma criação somente via releitura do UUID e campos normalizados", async () => {
    const rpc = vi.fn().mockResolvedValueOnce(ok(receipt)).mockResolvedValueOnce(ok(syntheticRecord));
    const pending = create();
    expect(await executeClientCommand(rpc, pending)).toEqual({ kind: "confirmed", record: parseClientRecord(syntheticRecord, id) });
    expect(rpc.mock.calls).toEqual([
      ["eut_admin_client_record_command", { _request_id: requestId, _action: "create", _record_id: null,
        _expected_revision: null, _fields: pending.intent.fields, _reason: "Cadastro solicitado" }],
      ["eut_admin_client_record_get", { _record_id: id }],
    ]);
  });
  it("após recibo, só relê: divergência de campos ou revisão não confirma", async () => {
    const rpc = vi.fn().mockResolvedValueOnce(ok(receipt)).mockResolvedValueOnce(ok({ ...syntheticRecord, revision: 2 }))
      .mockResolvedValueOnce(ok({ ...syntheticRecord, phone: null })).mockResolvedValueOnce(ok(syntheticRecord));
    const first = await executeClientCommand(rpc, create());
    expect(first.kind).toBe("uncertain");
    if (first.kind !== "uncertain") throw new Error("expected uncertain");
    const second = await executeClientCommand(rpc, first.pending);
    expect(second.kind).toBe("uncertain");
    if (second.kind !== "uncertain") throw new Error("expected uncertain");
    expect((await executeClientCommand(rpc, second.pending)).kind).toBe("confirmed");
    expect(rpc.mock.calls.map(([name]) => name)).toEqual([
      "eut_admin_client_record_command", "eut_admin_client_record_get", "eut_admin_client_record_get", "eut_admin_client_record_get",
    ]);
  });
  it("recupera resposta perdida com a mesma chave e payload até confirmação", async () => {
    const rpc = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(error("42501"))
      .mockResolvedValueOnce(ok({ ...receipt, idempotent: true })).mockResolvedValueOnce(ok(syntheticRecord));
    const first = await executeClientCommand(rpc, create());
    if (first.kind !== "uncertain") throw new Error("expected uncertain");
    const second = await executeClientCommand(rpc, first.pending);
    if (second.kind !== "uncertain") throw new Error("expected uncertain");
    expect((await executeClientCommand(rpc, second.pending)).kind).toBe("confirmed");
    expect(rpc.mock.calls[0]).toEqual(rpc.mock.calls[1]);
    expect(rpc.mock.calls[0]).toEqual(rpc.mock.calls[2]);
  });
  it("nega recusa definitiva, não mostra erro privado, nem consulta recibo inválido", async () => {
    const rpc = vi.fn().mockResolvedValueOnce(error("42501")).mockResolvedValueOnce(ok({ ...receipt, record_id: other }));
    const rejected = await executeClientCommand(rpc, create());
    expect(rejected.kind).toBe("rejected");
    expect(JSON.stringify(rejected)).not.toContain("private error");
    expect((await executeClientCommand(rpc, create())).kind).toBe("uncertain");
    expect(rpc).toHaveBeenCalledTimes(2);
  });
  it("edita, arquiva e restaura apenas o UUID/revisão atuais; não desfaz restrição", async () => {
    const before = parseClientRecord(syntheticRecord, id)!;
    const edit = prepareAdminClientIntent({ action: "update", requestId, reason: "Atualização solicitada", recordId: id,
      expectedRevision: 1, fields: { ...fields, name: "Cliente atualizado", phone: { kind: "keep" }, email: { kind: "remove" } } }, [city], before);
    if (!edit.ok) throw new Error(edit.issues.join("; "));
    const changed = { ...syntheticRecord, revision: 2, name: "Cliente atualizado", email: null };
    const arch = { ...changed, revision: 3, archived: true, admin_active: false, contact_restricted: true };
    const restored = { ...arch, revision: 4, archived: false, admin_active: false };
    const rpc = vi.fn().mockResolvedValueOnce(ok({ ...receipt, revision: 2, created: false })).mockResolvedValueOnce(ok(changed))
      .mockResolvedValueOnce(ok({ ...receipt, revision: 3, created: false, admin_active: false, archived: true })).mockResolvedValueOnce(ok(arch))
      .mockResolvedValueOnce(ok({ ...receipt, revision: 4, created: false, admin_active: false })).mockResolvedValueOnce(ok(restored));
    expect((await executeClientCommand(rpc, { intent: edit.value, before })).kind).toBe("confirmed");
    const updated = parseClientRecord(changed, id)!;
    const archive = prepareAdminClientIntent({ requestId, action: "archive", recordId: id, expectedRevision: 2, reason: "Arquivo solicitado" }, [], updated);
    if (!archive.ok) throw new Error(archive.issues.join("; "));
    expect((await executeClientCommand(rpc, { intent: archive.value, before: updated })).kind).toBe("confirmed");
    const archived = parseClientRecord(arch, id)!;
    const restore = prepareAdminClientIntent({ requestId, action: "restore", recordId: id, expectedRevision: 3, reason: "Restauro solicitado" }, [], archived);
    if (!restore.ok) throw new Error(restore.issues.join("; "));
    const result = await executeClientCommand(rpc, { intent: restore.value, before: archived });
    expect(result).toEqual({ kind: "confirmed", record: parseClientRecord(restored, id) });
  });
});

describe("A1.6 identidade exata após prova", () => {
  const linked = {...syntheticRecord, revision: 2, auth_user_id: other, account_exists: true, account_restricted: false};
  const row = {user_key: "account:" + other, record_key: "account:" + other, auth_user_id: other, roles: ["cliente"], linked_client: linked};
  it("abre uma única ficha vinculada por UUID e recusa associação divergente", () => {
    expect(manualClientId(row)).toBe(id);
    expect(linkedClientRecord(row)?.authUserId).toBe(other);
    expect(linkedClientRecord(row)?.accountExists).toBe(true);
    expect(manualClientId({...row, user_key: "account:" + id})).toBeNull();
    expect(manualClientId({...row, linked_client: {...linked, auth_user_id: requestId}})).toBeNull();
    expect(manualClientId({...row, linked_client: {...linked, account_exists: false}})).toBeNull();
    expect(parseClientRecord({...linked, account_restricted: undefined}, id)).toBeNull();
    expect(parseClientRecord({...linked, account_exists: false, account_restricted: true}, id)?.accountRestricted).toBe(true);
    expect(parseClientRecord({...syntheticRecord, account_exists: true}, id)).toBeNull();
  });
  it("não confirma gravação cujo vínculo mudou durante a releitura", async () => {
    const pending = create();
    const rpc = vi.fn().mockResolvedValueOnce(ok(receipt)).mockResolvedValueOnce(ok({...linked, revision: 1}));
    expect((await executeClientCommand(rpc,pending)).kind).toBe("uncertain");
  });
});

describe("A1.8 conflito determinístico de revisão no gateway", () => {
  it("PT409 rejeita comando novo e exige releitura; após transporte incerto não perde o UUID", async () => {
    const pending = create();
    const rpc = vi.fn().mockResolvedValueOnce({data:null,error:{code:"PT409"}})
      .mockRejectedValueOnce(new Error("timeout")).mockResolvedValueOnce({data:null,error:{code:"PT409"}});
    expect(await executeClientCommand(rpc,pending)).toMatchObject({kind:"rejected",reload:true});
    const lost=await executeClientCommand(rpc,pending);
    expect(lost.kind).toBe("uncertain");
    if(lost.kind==="uncertain") expect(await executeClientCommand(rpc,lost.pending)).toMatchObject({kind:"uncertain",pending:{intent:pending.intent}});
  });
});
