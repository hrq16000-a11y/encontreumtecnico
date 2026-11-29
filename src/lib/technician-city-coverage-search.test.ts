import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  candidates: [] as Array<Record<string, unknown>>,
  blockedIds: new Set<string>(),
  adminProfiles: [] as Array<Record<string, unknown>>,
  municipalities: [{ id: 4106902, name: "Curitiba", uf: "PR" }] as Array<{id: number; name: string; uf: string; latitude?: number; longitude?: number}>,
  baseReads: 0,
  coverageReads: 0,
  municipalityReads: 0,
}));

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({ inputValidator: () => ({ handler: (fn: (...args: never[]) => unknown) => fn }) }),
}));
vi.mock("@tanstack/react-start/server", () => ({
  getRequestHeader: () => undefined,
  setResponseHeader: vi.fn(),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: (table: string) => {
      let requestedUf: string | null = null;
      let requestedCity: string | null = null;
      let coverageIds: number[] | null = null;
      const query = {
        select: () => query,
        eq: (field: string, value: string) => {
          if (field === "state_uf" || field === "uf") requestedUf = value;
          return query;
        },
        ilike: (field: string, value: string) => {
          if (field === "city" || field === "name") requestedCity = value.replace(/%/g, "").toLowerCase();
          return query;
        },
        overlaps: (_field: string, ids: number[]) => {
          coverageIds = ids;
          return query;
        },
        contains: () => query,
        order: () => query,
        limit: async () => {
          if (table === "eut_ibge_municipalities") state.municipalityReads++;
          return { data: table === "eut_ibge_municipalities"
            ? state.municipalities.filter(m => (!requestedUf || m.uf === requestedUf) &&
              (!requestedCity || m.name.toLowerCase().includes(requestedCity))) : [], error: null };
        },
        in: async (field: string, ids: Array<number|string>) => ({
          data: table === "eut_ibge_municipalities" ? state.municipalities.filter(m => ids.includes(field === "name" ? m.name : m.id)) : [],
          error: null,
        }),
        range: async (from: number, to: number) => {
          if (table !== "technicians") return { data: [], error: null };
          if (coverageIds) state.coverageReads++;
          else state.baseReads++;
          const matches = state.candidates.filter(row => {
            if (requestedUf && row['state_uf'] !== requestedUf) return false;
            if (requestedCity && !String(row['city']).toLowerCase().includes(requestedCity)) return false;
            if (coverageIds && !(row['coverage_city_ids'] as number[]).some(id => coverageIds!.includes(id))) return false;
            return true;
          });
          return { data: matches.slice(from, to + 1), error: null };
        },
      };
      return query;
    },
    rpc: async (name: string, args?: { _ids?: string[]; _offset?: number; _limit?: number }) => ({
      data: name === "eut_public_eligible_technician_ids"
        ? (args?._ids ?? []).filter(id => !state.blockedIds.has(id))
          .map(technician_id => ({ technician_id }))
        : name === "eut_public_admin_technicians"
          ? state.adminProfiles.slice(args?._offset ?? 0, (args?._offset ?? 0) + (args?._limit ?? 200)) : [],
      error: null,
    }),
  }),
}));
import { listApprovedTechnicians } from "./technicians.functions";

const make = (n: number, city: string, uf: string, covered: number[] = []) => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  public_slug: `profissional-${n}`,
  display_name: `Profissional ${n}`,
  city, state_uf: uf, neighborhood: null, region: null, bio: null, avatar_path: null,
  service_radius_km: null, coverage_city_ids: covered, specialties: [], service_slugs: [],
});

const admin = (n: number, city: string, uf: string, covered: number[] = [], statewide = false) => {
  const row = make(n, city, uf, covered);
  return { ...row, public_slug: `tecnico-${row.id.replace(/-/g, "")}`, covers_entire_state: statewide };
};

const search = (page = 1) => ({ data: {
  especialidade: "Todas", cidade: "Curitiba", uf: "PR", regiao: "",
  servico: "", bairro: "", prioridade: "", pagina: page,
}});

beforeEach(() => {
  state.candidates = [
    make(1, "Curitiba", "PR"),
    make(2, "Campinas", "SP", [4106902]),
    make(3, "Florianópolis", "SC"),
  ];
  state.blockedIds.clear();
  state.adminProfiles = [];
  state.municipalities = [{ id: 4106902, name: "Curitiba", uf: "PR" }];
  state.baseReads = 0;
  state.coverageReads = 0;
  state.municipalityReads = 0;
});

describe("busca municipal por cidade-base e cobertura declarada", () => {
  it("inclui profissional com base em outra UF somente quando cobre a cidade consultada", async () => {
    const result = await listApprovedTechnicians(search());
    expect(result.map(row => row.id)).toEqual([make(1, "", "").id, make(2, "", "").id]);
    expect(state.baseReads).toBeGreaterThan(0);
    expect(state.coverageReads).toBeGreaterThan(0);
    expect(state.municipalityReads).toBe(1);
    expect(result.every(row => !("phone" in row) && !("email" in row))).toBe(true);
  });

  it("valida a UF e o município em conjunto nas duas fontes e conserva cobertura estadual real", async () => {
    // Simulate the public RPC's separate UF/city predicates returning a false
    // positive (base homonym in another UF, coverage in PR but another city).
    state.municipalities.push({ id: 4113700, name: "Londrina", uf: "PR" },
      { id: 4200010, name: "Curitiba", uf: "SC" }, { id: 4100001, name: "Curitiba Nova", uf: "PR" });
    state.candidates.push(make(7, "Curitiba Nova", "PR", [4100001]));
    state.adminProfiles = [
      admin(4, "Curitiba", "SC", [4113700]),
      admin(5, "Campinas", "SP", [4106902]),
      admin(6, "Londrina", "PR", [], true),
      admin(8, "Curitiba Nova", "PR", [4100001]),
      admin(9, "Curitiba", "PR", [4106902]),
      admin(10, "Curitiba", "PR", [4106902]),
    ];
    state.candidates.push(make(10, "Curitiba", "PR", [4106902]));
    const result = await listApprovedTechnicians(search());
    expect(new Set(result.map(row => row.id))).toEqual(new Set([1, 2, 5, 6, 9, 10].map(n => make(n, "", "").id)));
    expect(result).toHaveLength(6);
    expect(result.find(row => row.id === make(10, "", "").id)?.public_slug).toBe("profissional-10");
  });

  it("não inventa cobertura estadual para cidade que não consta no IBGE", async () => {
    state.municipalities = [];
    state.candidates = [];
    state.adminProfiles = [admin(11, "Londrina", "PR", [], true)];
    const result = await listApprovedTechnicians({ data: { ...search().data, cidade: "Cidade inexistente" } });
    expect(result).toEqual([]);
  });

  it("aplica elegibilidade e pagina depois de consolidar as duas consultas", async () => {
    state.candidates = Array.from({ length: 105 }, (_, index) => make(index + 10, "Curitiba", "PR"));
    state.candidates.push(make(999, "Campinas", "SP", [4106902]));
    state.blockedIds.add(make(10, "", "").id);
    const first = await listApprovedTechnicians(search());
    const second = await listApprovedTechnicians(search(2));
    expect(first).toHaveLength(100);
    expect(second).toHaveLength(5);
    expect([...first, ...second].some(row => row.id === make(999, "", "").id)).toBe(true);
    expect([...first, ...second].some(row => row.id === make(10, "", "").id)).toBe(false);
    expect(new Set([...first, ...second].map(row => row.id)).size).toBe(105);
  });
});

describe("alternativas geográficas verificáveis", () => {
  it("distingue cobertura declarada, raio aproximado, município próximo e outras localidades", async () => {
    state.municipalities = [
      { id: 4106902, name: "Curitiba", uf: "PR", latitude: -25.4284, longitude: -49.2733 },
      { id: 4125506, name: "São José dos Pinhais", uf: "PR", latitude: -25.5347, longitude: -49.2031 },
      { id: 4104204, name: "Campo Largo", uf: "PR", latitude: -25.4594, longitude: -49.5308 },
    ];
    state.candidates = [
      make(3, "Florianópolis", "SC"), make(5, "Campo Largo", "PR"),
      { ...make(4, "São José dos Pinhais", "PR"), service_radius_km: 30 },
      make(2, "Campinas", "SP", [4106902]), make(1, "Curitiba", "PR"),
    ];
    const result = await listApprovedTechnicians({ data: { ...search().data, prioridade: "regiao" } });
    expect(result.map(row => row.search_coverage?.kind)).toEqual([
      "declared-city", "base-city", "radius-reference", "nearby-reference", "other",
    ]);
    expect(result[2]?.search_coverage?.referenceKm).toBeLessThan(30);
    expect(result.every(row => !("phone" in row) && !("email" in row))).toBe(true);
  });
  it("não rotula município inexistente como atendido na busca regional", async () => {
    state.municipalities = [];
    state.candidates = [];
    state.adminProfiles = [admin(11, "Londrina", "PR", [], true)];
    const result = await listApprovedTechnicians({ data: { ...search().data, cidade: "Cidade inexistente", prioridade: "regiao" } });
    expect(result[0]?.search_coverage?.kind).toBe("same-state");
    expect(result[0]?.search_coverage?.municipalityId).toBeUndefined();
  });
});
