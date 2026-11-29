import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  headers: {} as Record<string, string>,
  catalogValid: true,
  catalogLookups: 0,
  adminProfiles: [] as Array<Record<string, unknown>>,
  revokedIds: new Set<string>(),
  onlineIds: new Set<string>(),
  pageRanges: [] as Array<[number, number]>,
  profiles: [
    { id: "11111111-1111-4111-8111-111111111111", public_slug: "profissional-distante", display_name: "Profissional distante", city: "Tubarão", state_uf: "SC", neighborhood: null, region: null, bio: null, avatar_path: null, specialties: ["redes"], service_slugs: ["wifi"], service_radius_km: null, coverage_city_ids: [], service_modalities: [] as string[] },
    { id: "22222222-2222-4222-8222-222222222222", public_slug: "profissional-local", display_name: "Profissional local", city: "Curitiba", state_uf: "PR", neighborhood: null, region: null, bio: null, avatar_path: null, specialties: ["redes"], service_slugs: ["wifi"], service_radius_km: null, coverage_city_ids: [], service_modalities: [] as string[] },
  ],
}));

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({ inputValidator: () => ({ handler: (fn: (...args: never[]) => unknown) => fn }) }),
}));
vi.mock("@tanstack/react-start/server", () => ({
  getRequestHeader: (key: string) => state.headers[key],
  setResponseHeader: vi.fn(),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: (table: string) => {
      let start = 0;
      let end = 99;
      let municipalityName = "";
      const query = {
        select: () => query,
        eq: () => query,
        ilike: (field: string, value: string) => { if (table === "eut_ibge_municipalities" && field === "name") municipalityName = value.replace(/%/g, ""); return query; },
        order: () => query,
        limit: () => {
          if (table === "eut_ibge_municipalities") {
            state.catalogLookups++;
            return Promise.resolve({ data: state.catalogValid ? (municipalityName === "Tubarão" ? [{ id: 4218707, name: "Tubarão", uf: "SC" }] : [{ id: 4106902, name: "Curitiba", uf: "PR" }]) : [], error: null });
          }
          return Promise.resolve({ data: [], error: null });
        },
        contains: () => query,
        overlaps: () => query,
        range: (from: number, to: number) => {
          start = from;
          end = to;
          if (table === "technicians") state.pageRanges.push([from, to]);
          return query;
        },
        then: (fulfilled: (result: { data: typeof state.profiles; error: null }) => unknown) =>
          Promise.resolve({ data: state.profiles.slice(start, end + 1), error: null }).then(fulfilled),
        in: () => Promise.resolve({ data: [], error: null }),
      };
      return query;
    },
    rpc: (name: string, args?: { _ids?: string[]; _offset?: number; _limit?: number; _technician_ids?: string[] }) => Promise.resolve({
      data: name === "eut_public_eligible_technician_ids"
        ? (args?._ids ?? []).filter(id => !state.revokedIds.has(id)).map(technician_id => ({ technician_id }))
        : name === "eut_public_admin_technicians"
          ? state.adminProfiles.slice(args?._offset ?? 0, (args?._offset ?? 0) + (args?._limit ?? 200))
          : name === "eut_online_published_ids"
            ? (args?._technician_ids ?? []).filter(id => state.onlineIds.has(id)).map(technician_id => ({ technician_id })) : [],
      error: null,
    }),
  }),
}));

import { listApprovedTechnicians } from "./technicians.functions";

const baseProfiles = state.profiles.slice();
const uuid = (n: number) => {
  const hex = n.toString(16).padStart(12, "0");
  return `00000000-0000-4000-8000-${hex}`;
};
const profile = (n: number, city: string, state_uf: string) => ({
  ...baseProfiles[0]!, id: uuid(n), public_slug: `profissional-${n}`,
  display_name: `Profissional ${n}`, city, state_uf,
});
const adminProfile = (n: number, city: string, state_uf: string) => ({
  ...profile(n, city, state_uf), public_slug: `tecnico-${uuid(n).replace(/-/g, "")}`,
  covers_entire_state: false,
});

const query = (overrides: Partial<{ cidade: string; uf: string; bairro: string; regiao: string; prioridade: string; modalidade: string }> = {}) => ({
  especialidade: "Todas", cidade: "", regiao: "", servico: "", uf: "", bairro: "", prioridade: "", modalidade: "", pagina: 1,
  ...overrides,
});

beforeEach(() => {
  state.headers = { "x-vercel-ip-country": "BR", "x-vercel-ip-country-region": "PR", "x-vercel-ip-city": "Curitiba" };
  state.catalogValid = true;
  state.catalogLookups = 0;
  state.profiles = baseProfiles.slice();
  state.adminProfiles = [];
  state.revokedIds.clear();
  state.onlineIds.clear();
  state.pageRanges = [];
});

describe("ordenação regional automática do diretório", () => {
  it("mostra primeiro o município aproximado válido sem expor IP ou exigir GPS", async () => {
    const results = await listApprovedTechnicians({ data: query() });
    expect(results.map(item => item.display_name)).toEqual(["Profissional local", "Profissional distante"]);
    expect(state.catalogLookups).toBe(1);
    expect(results.every(item => !("phone" in item) && !("email" in item))).toBe(true);
  });

  it("não força região quando a localização por IP é inválida ou não está no IBGE", async () => {
    state.catalogValid = false;
    expect((await listApprovedTechnicians({ data: query() }))[0]?.city).toBe("Tubarão");
    state.headers["x-vercel-ip-country"] = "US";
    state.catalogLookups = 0;
    expect((await listApprovedTechnicians({ data: query() }))[0]?.city).toBe("Tubarão");
    expect(state.catalogLookups).toBe(0);
  });

  it("respeita escolha manual de cidade/UF e nunca usa a dica de IP nesse caso", async () => {
    await listApprovedTechnicians({ data: query({ cidade: "Tubarão", uf: "SC" }) });
    // A manual city now resolves declared municipal coverage in IBGE,
    // but must not consult or override the IP-derived location.
    expect(state.catalogLookups).toBe(1);
    const ranked = await listApprovedTechnicians({ data: query({ cidade: "Tubarão", uf: "SC", prioridade: "regiao" }) });
    expect(ranked[0]?.city).toBe("Tubarão");
    expect(state.catalogLookups).toBe(2);
  });

  it("prioriza os técnicos de páginas posteriores antes de paginar os resultados globais", async () => {
    state.profiles = Array.from({ length: 505 }, (_, n) => profile(n + 10, "Tubarão", "SC"));
    const local = profile(990, "Curitiba", "PR");
    state.profiles.push(local); // 506º registro: só aparece depois do primeiro lote de 500.
    const first = await listApprovedTechnicians({ data: query() });
    expect(first).toHaveLength(100);
    expect(first[0]?.id).toBe(local.id);
    expect(state.pageRanges).toContainEqual([500, 999]);
    const second = await listApprovedTechnicians({ data: { ...query(), pagina: 2 } });
    expect(second).toHaveLength(100);
    expect(new Set([...first, ...second].map(item => item.id)).size).toBe(200);
    expect(second.some(item => item.id === local.id)).toBe(false);
  });

  it("filtra declarações explícitas das duas origens antes de paginar, sem incluir híbrido ou desconhecidos", async () => {
    state.profiles = Array.from({length: 505}, (_, n) => profile(n + 10, "Tubarão", "SC"));
    const native = {...profile(990, "Curitiba", "PR"), service_modalities: ["remote"]};
    state.profiles.push(native, {...profile(991, "Curitiba", "PR"), service_modalities: ["hybrid"]});
    state.adminProfiles = Array.from({length: 203}, (_, n) => adminProfile(n + 1000, "Tubarão", "SC"));
    const imported = {...adminProfile(1300, "Curitiba", "PR"), service_modalities: ["remote"]};
    state.adminProfiles.push(imported, {...adminProfile(1301, "Curitiba", "PR"), service_modalities: ["onsite"]});
    const result = await listApprovedTechnicians({data: query({modalidade: "remote"})});
    expect(new Set(result.map(row => row.id))).toEqual(new Set([native.id, imported.id]));
    expect(result.every(row => row.service_modalities?.includes("remote"))).toBe(true);
    expect(await listApprovedTechnicians({data: {...query({modalidade:"remote"}),pagina:2}})).toEqual([]);
  });

  it("inclui na mesma classificação os importados após o limite de 200 da RPC", async () => {
    state.profiles = [];
    state.adminProfiles = Array.from({ length: 203 }, (_, n) => adminProfile(n + 1000, "Tubarão", "SC"));
    const local = adminProfile(1300, "Curitiba", "PR");
    state.adminProfiles.push(local);
    const results = await listApprovedTechnicians({ data: query() });
    expect(results).toHaveLength(100);
    expect(results[0]?.id).toBe(local.id);
    expect(results.every(row => !('phone' in row) && !('email' in row))).toBe(true);
  });

  it("não promove um técnico revogado mesmo se for o único na cidade aproximada", async () => {
    const local = profile(2000, "Curitiba", "PR");
    state.profiles = [profile(2001, "Tubarão", "SC"), local];
    state.revokedIds.add(local.id);
    expect((await listApprovedTechnicians({ data: query() })).map(item => item.id))
      .toEqual([uuid(2001)]);
  });

  it("sem localização válida consolida as duas fontes antes de paginar sem inventar região", async () => {
    state.headers["x-vercel-ip-country"] = "US";
    state.profiles = Array.from({ length: 505 }, (_, n) => profile(n + 3000, "Tubarão", "SC"));
    const priority = profile(3999, "Campinas", "SP");
    state.profiles.push(priority);
    state.onlineIds.add(priority.id);
    state.revokedIds.add(state.profiles[0]!.id);
    state.adminProfiles = Array.from({ length: 203 }, (_, n) => adminProfile(n + 4000, "Curitiba", "PR"));
    const first = await listApprovedTechnicians({ data: query() });
    expect(first).toHaveLength(100);
    expect(first[0]?.id).toBe(priority.id);
    expect(state.pageRanges).toContainEqual([500, 999]);
    expect(state.catalogLookups).toBe(0);
    const pages = await Promise.all([2, 3, 4, 5, 6, 7, 8].map(pagina =>
      listApprovedTechnicians({ data: { ...query({ prioridade: "nacional" }), pagina } })));
    const all = [first, ...pages].flat();
    expect(all).toHaveLength(708);
    expect(new Set(all.map(row => row.id)).size).toBe(708);
    expect(all.some(row => row.id === uuid(3000))).toBe(false);
    expect(all.some(row => row.id === uuid(4202))).toBe(true);
    expect(pages.at(-1)).toHaveLength(8);
  });
});
