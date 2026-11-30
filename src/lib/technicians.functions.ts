import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, setResponseHeader } from "@tanstack/react-start/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { declaredServiceModalities, filterDeclaredServiceModalities, isServiceModality, type ServiceModality } from "@/lib/service-modality-contract";
import type { Database } from "@/integrations/supabase/types";
import { localMatchLevel, rankTechniciansByDeclaredArea, type DeclaredArea } from "@/lib/technician-local-ranking";
import { exactMunicipality, hasReferenceCoordinates, operationalCoverage, type MunicipalityReference, type OperationalCoverage } from "@/lib/operational-coverage";
import { collectPublicDirectoryPages, publicDirectoryPage } from "@/lib/public-directory-pagination";
import { automaticRegionalRankingArea, parseVercelRegion } from "@/lib/regional-suggestion";
import { isValidTechnicianId, isValidTechnicianSlug } from "@/lib/technician-id";
import { sanitizePublicTechnician } from "@/lib/public-profile-text";
import { readPublicEligibleRows, type PublicEligibilityRpc } from "@/lib/public-eligibility";
import { technicianOperationsSchema, type TechnicianOperations } from "@/lib/technician-operations-contract";

export type PublicTechnician = {
  id: string;
  public_slug: string;
  display_name: string;
  specialties: string[];
  service_slugs: string[];
  state_uf: string | null;
  neighborhood: string | null;
  city: string;
  region: string | null;
  bio: string | null;
  avatar_path: string | null;
  service_radius_km: number | null;
  coverage_city_ids: number[];
  coverage_cities?: Array<{ id: number; name: string; uf: string }>;
  operations?: TechnicianOperations | null;
  /** Per-search, public municipal reference evidence; never the customer location or GPS. */
  search_coverage?: OperationalCoverage;
  /** Optional explicit public declarations; absent means unknown, never inferred. */
  service_modalities?: ServiceModality[];
  covers_entire_state?: boolean;
  online_now: boolean;
  pioneer_bronze?: boolean;
  referral_highlight?: boolean;
};

const COLUMNS = "id, public_slug, display_name, specialties, service_slugs, city, state_uf, neighborhood, region, bio, avatar_path, service_radius_km, coverage_city_ids, service_modalities";
const PUBLIC_BATCH = 500;
const ADMIN_BATCH = 200; // The existing public admin RPC caps _limit at 200.
const DIRECTORY_CEILING = 50_000;
const ENRICHMENT_BATCH = 250;

function batches<T>(items: readonly T[], size = ENRICHMENT_BATCH): T[][] {
  const output: T[][] = [];
  for (let i = 0; i < items.length; i += size) output.push(items.slice(i, i + size));
  return output;
}

async function mapBatches<T, U>(items: readonly T[], read: (part: T[]) => Promise<U>, size = ENRICHMENT_BATCH): Promise<U[]> {
  const groups = batches(items, size);
  const results: U[] = [];
  // Modest concurrency keeps nationwide directories from making thousands of
  // sequential calls, without flooding the shared public Supabase project.
  for (let index = 0; index < groups.length; index += 4) {
    results.push(...await Promise.all(groups.slice(index, index + 4).map(read)));
  }
  return results;
}

// Owner-authorized technicians can be listed without creating fake Auth accounts.
// The database RPC exposes public fields only and checks private moderation state.
const adminPublicRow = z.object({
  id: z.string().uuid(),
  public_slug: z.string().regex(/^tecnico-[a-f0-9]{32}$/),
  display_name: z.string().min(3).max(120),
  specialties: z.array(z.string()),
  service_slugs: z.array(z.string()),
  city: z.string(),
  state_uf: z.string().nullable(),
  covers_entire_state: z.boolean(),
  neighborhood: z.string().nullable(),
  region: z.string().nullable(),
  bio: z.string().nullable(),
  avatar_path: z.string().nullable(),
  service_radius_km: z.number().nullable(),
  coverage_city_ids: z.array(z.number().int()),
  service_modalities: z.unknown().optional(),
});

async function listAdminPublished(filters: {
  slug?: string | undefined; category?: string | undefined; service?: string | undefined;
  uf?: string | undefined; city?: string | undefined; region?: string | undefined;
  neighborhood?: string | undefined; offset?: number; limit?: number;
  hydrateCoverage?: boolean;
}): Promise<PublicTechnician[]> {
  // No neighborhood was supplied for these imports; never invent a match.
  if (filters.neighborhood) return [];
  const { data, error } = await (publicClient() as unknown as SupabaseClient).rpc(
    "eut_public_admin_technicians", {
      _slug: filters.slug ?? null,
      _category: filters.category ?? null,
      _service: filters.service ?? null,
      _uf: filters.uf ?? null,
      _city: filters.city ?? null,
      _region: filters.region ?? null,
      _limit: filters.slug ? 1 : filters.limit ?? 200,
      _offset: filters.slug ? 0 : filters.offset ?? 0,
    },
  );
  if (error) throw new Error("Não foi possível consultar o catálogo de técnicos.");
  const rows = z.array(adminPublicRow).parse(data);
  const sanitized = rows.map((r) => ({
    ...sanitizePublicTechnician(r),
    service_modalities: declaredServiceModalities(r.service_modalities),
    online_now: false,
    pioneer_bronze: false,
    referral_highlight: false,
  }));
  return filters.hydrateCoverage === false ? sanitized : withCoverageCities(sanitized);
}

// Links e classificação por IA anteriores usavam rótulos, não identificadores.
const LEGACY_CATEGORY_ALIASES: Record<string, string> = {
  "Ar-condicionado": "climatizacao",
  "Automação": "automacao",
  CFTV: "cftv",
  Computador: "computadores",
  Comunicações: "comunicacoes",
  Elétrica: "eletrica",
  Gráfica: "design-grafico",
  Impressora: "impressoras",
};

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h, cache: "no-store" });
      },
    },
  });
}

async function withOnlineStatus(
  rows: Array<Omit<PublicTechnician, "online_now">>,
): Promise<PublicTechnician[]> {
  if (!rows.length) return [];
  try {
    // Anonymous access is limited to online signals for these already-public IDs.
    const dataSets = await mapBatches(rows.map(row => row.id), async (ids) => {
      const { data, error } = await (publicClient() as unknown as SupabaseClient)
        .rpc("eut_online_published_ids", { _technician_ids: ids });
      if (error) throw error;
      return Array.isArray(data) ? data as Array<{ technician_id: string }> : [];
    });
    const onlineIds = new Set(dataSets.flat().map(item => item.technician_id));
    return rows.map((row) => ({
      ...row,
      online_now: onlineIds.has(row.id),
    })).sort((a, b) => Number(b.online_now) - Number(a.online_now));
  } catch {
    // Never claim a technician is online if a presence lookup fails.
    return rows.map((row) => ({ ...row, online_now: false }));
  }
}

/** Only public approved technician IDs, never pre-registration identities. */
async function withPioneerBadges(rows: PublicTechnician[]): Promise<PublicTechnician[]> {
  if (!rows.length) return [];
  try {
    const dataSets = await mapBatches(rows.map(row => row.id), async (group) => {
      const { data, error } = await (publicClient() as unknown as SupabaseClient)
        .from("eut_pioneer_badges").select("technician_id").in("technician_id", group);
      if (error) throw error;
      return Array.isArray(data) ? data as Array<{ technician_id: string }> : [];
    });
    const ids = new Set(dataSets.flat().map(badge => badge.technician_id));
    return rows.map((row) => ({ ...row, pioneer_bronze: ids.has(row.id) }));
  } catch {
    return rows.map((row) => ({ ...row, pioneer_bronze: false }));
  }
}

/** Anonymous lookup returns only public approved IDs; never referral identities. */
async function withReferralHighlights(rows: PublicTechnician[], area?: DeclaredArea | null): Promise<PublicTechnician[]> {
  if (!rows.length) return [];
  try {
    const dataSets = await mapBatches(rows.map(row => row.id), async (ids) => {
      const { data, error } = await (publicClient() as unknown as SupabaseClient)
        .rpc("eut_public_referral_highlights", { _technician_ids: ids });
      if (error) throw error;
      return Array.isArray(data) ? data as Array<{ technician_id: string }> : [];
    });
    const highlighted = new Set(dataSets.flat().map(record => record.technician_id));
    return rows.map((row) => ({
      ...row,
      // Profile detail may show the active benefit; directory cards show it
      // only inside the technician's actual regional/declared coverage.
      referral_highlight: highlighted.has(row.id) && (!area || (
        Boolean(area.uf.trim()) && localMatchLevel(row, area) >= 1
      )),
    }));
  } catch {
    // A backend outage never grants an unverified spotlight.
    return rows.map((row) => ({ ...row, referral_highlight: false }));
  }
}

/** Expand only catalog-backed municipality labels, never private addresses or GPS. */
async function withCoverageCities(rows: PublicTechnician[]): Promise<PublicTechnician[]> {
  const codes = [...new Set(rows.flatMap((t) => t.coverage_city_ids ?? []))];
  if (!codes.length) return rows.map((row) => ({ ...row, coverage_cities: [] }));
  try {
    const dataSets = await mapBatches(codes, async (ids) => {
      const { data, error } = await (publicClient() as unknown as SupabaseClient)
        .from("eut_ibge_municipalities").select("id,name,uf").in("id", ids);
      if (error) throw error;
      return Array.isArray(data) ? data as Array<{ id: number; name: string; uf: string }> : [];
    });
    const byCode = new Map(dataSets.flat().map(city => [city.id, city] as const));
    return rows.map((row) => ({
      ...row,
      coverage_cities: (row.coverage_city_ids ?? []).flatMap((id) => {
        const city = byCode.get(id);
        return city ? [city] : [];
      }),
    }));
  } catch {
    // No guesswork when the official catalog is inaccessible.
    return rows.map((row) => ({ ...row, coverage_cities: [] }));
  }
}

/** Batch official base-city references, not technicians' GPS or addresses.
 * A catalog failure removes only proximity/radius alternatives. Explicit ID
 * coverage and verified city-base matching remain intact. */
async function withOperationalCoverage(rows: PublicTechnician[], area: DeclaredArea, target: MunicipalityReference | null): Promise<PublicTechnician[]> {
  let references: MunicipalityReference[] = [];
  if (hasReferenceCoordinates(target) && rows.length && area.modalidade !== "remote") {
    const names = [...new Set(rows.filter(row => ["same-state", "other"].includes(operationalCoverage(row, area, target, null).kind)).map(row => row.city?.trim()).filter(name => name && name.length <= 100))];
    try {
      const batches = await mapBatches(names, async names => {
        const { data, error } = await publicClient().from("eut_ibge_municipalities")
          .select("id,name,uf,latitude,longitude").in("name", names);
        if (error) throw error;
        return data ?? [];
      }, 50);
      references = batches.flat();
    } catch { /* Don't guess geographic distance during a catalog outage. */ }
  }
  return rows.map(row => {
    const base = row.state_uf ? exactMunicipality(references, { uf: row.state_uf, cidade: row.city }) : null;
    return { ...row, search_coverage: operationalCoverage(row, area, target, base) };
  });
}

// Strip characters that would break PostgREST ilike filters.
const clean = (s: string) => s.replace(/[%,()*\\]/g, " ").trim().slice(0, 80);

export const listApprovedTechnicians = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z.object({ especialidade: z.string().max(80), cidade: z.string().max(80), regiao: z.string().max(80), servico: z.string().max(80).default(""), uf: z.string().max(2).default(""), bairro: z.string().max(80).default(""), prioridade: z.string().max(12).default(""), modalidade: z.string().refine(value => value === "" || isServiceModality(value)).default(""), pagina: z.number().int().min(1).max(1000).default(1) }).parse(d),
  )
  .handler(async ({ data }): Promise<PublicTechnician[]> => {
    setResponseHeader("Cache-Control", "no-store");
    // "Priorizar minha região" is not a strict geography filter. It ranks
    // among approved matching professionals so other regions remain options.
    const regionalPriority = data.prioridade === "regiao" && Boolean(data.uf || data.cidade.trim());
    const category = data.especialidade && data.especialidade !== "Todas"
      ? (LEGACY_CATEGORY_ALIASES[data.especialidade] ?? data.especialidade) : undefined;
    if (data.especialidade && data.especialidade !== "Todas") {
      const slug = category!;
      const { data: active, error: catalogError } = await (publicClient() as unknown as SupabaseClient)
        .from("eut_service_categories").select("slug").eq("slug", slug).eq("active", true).maybeSingle();
      if (catalogError) throw new Error("Não foi possível validar a categoria selecionada.");
      if (!active) return [];
    }
    if (data.servico) {
      const { data: offered, error: serviceError } = await (publicClient() as unknown as SupabaseClient)
        .from("eut_service_types").select("slug,category_slug").eq("slug", data.servico).eq("active", true).maybeSingle();
      if (serviceError) throw new Error("Não foi possível validar o serviço escolhido.");
      if (!offered) return [];
      if (data.especialidade && data.especialidade !== "Todas" && (LEGACY_CATEGORY_ALIASES[data.especialidade] ?? data.especialidade) !== offered.category_slug) return [];
    }
    const uf = data.uf.toUpperCase();
    if (uf) {
      if (!/^(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)$/.test(uf)) return [];
    }
    const bairro = clean(data.bairro);
    const city = clean(data.cidade);
    const region = clean(data.regiao);
    let rankingArea: DeclaredArea | null = regionalPriority
      ? { uf, cidade: data.cidade, bairro: data.bairro } : null;
    let targetMunicipality: MunicipalityReference | null = null;
    if (regionalPriority && city) {
      try {
        let query = publicClient().from("eut_ibge_municipalities")
          .select("id,name,uf,latitude,longitude").ilike("name", city);
        if (uf) query = query.eq("uf", uf);
        const { data: locations, error } = await query.limit(100);
        if (!error) targetMunicipality = exactMunicipality(locations ?? [], { uf, cidade: city });
      } catch { /* Unverified municipality is never labeled covered. */ }
    }
    if (!regionalPriority && data.prioridade !== "nacional") {
      const approximateArea = automaticRegionalRankingArea(data, parseVercelRegion({
        country: getRequestHeader("x-vercel-ip-country") ?? null,
        state: getRequestHeader("x-vercel-ip-country-region") ?? null,
        city: getRequestHeader("x-vercel-ip-city") ?? null,
      }));
      if (approximateArea) {
        try {
          // Trust the coarse IP city only when it exists in the IBGE catalog.
          const { data: municipality, error: catalogError } = await (publicClient() as unknown as SupabaseClient)
            .from("eut_ibge_municipalities").select("id,name,uf,latitude,longitude")
            .eq("uf", approximateArea.uf).ilike("name", approximateArea.cidade).limit(100);
          if (!catalogError) {
            targetMunicipality = exactMunicipality(municipality ?? [], approximateArea);
            if (targetMunicipality) rankingArea = approximateArea;
          }
        } catch { /* The absence of an official match must not create a location. */ }
      }
    }
    // A normal, unambiguous city search must also find declared covered cities,
    // rather than filtering eligible technicians solely by their base city.
    // Advanced neighborhood/region filters retain their existing semantics.
    const cityCoverageSearch = !regionalPriority && Boolean(city) && !bairro && !region;
    const coverageCityIds: number[] = [];
    const verifiedCityStates = new Set<string>();
    const normalizeCity = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("pt-BR");
    const normalizedCity = normalizeCity(city);
    if (cityCoverageSearch) {
      let municipalities = publicClient().from("eut_ibge_municipalities")
        .select("id,name,uf,latitude,longitude").ilike("name", `%${city}%`);
      if (uf) municipalities = municipalities.eq("uf", uf);
      const { data: locations, error: municipalityError } = await municipalities.limit(100);
      if (municipalityError) throw new Error("Não foi possível consultar os municípios atendidos.");
      const exact = (locations ?? []).filter(location => normalizeCity(location.name) === normalizedCity);
      targetMunicipality = exactMunicipality(exact, { uf, cidade: city });
      for (const location of exact) verifiedCityStates.add(location.uf);
      // An exact catalogue selection must not also match similarly named cities.
      // Keep partial-text discovery only when no exact IBGE match exists.
      for (const location of exact.length ? exact : (locations ?? [])) {
        if (Number.isInteger(location.id)) coverageCityIds.push(location.id);
      }
    }
    const matchesCityCoverage = (row: Pick<PublicTechnician, "city" | "state_uf" | "coverage_city_ids" | "covers_entire_state">) => {
      const state = row.state_uf ?? "";
      const baseMatches = verifiedCityStates.size
        ? verifiedCityStates.has(state) && normalizeCity(row.city) === normalizedCity
        : (!uf || state === uf) && normalizeCity(row.city).includes(normalizedCity);
      return baseMatches || (row.coverage_city_ids ?? []).some(id => coverageCityIds.includes(id)) ||
        (row.covers_entire_state === true && verifiedCityStates.has(state));
    };
    const loadApprovedPage = async (pageOffset: number, limit: number) => {
      let q = publicClient().from("technicians").select(COLUMNS)
        .eq("status", "aprovado")
        .order("created_at", { ascending: false })
        .order("id", { ascending: true });
      if (category) q = q.contains("specialties", [category]);
      if (data.servico) q = q.contains("service_slugs", [data.servico]);
      if (data.modalidade) q = q.contains("service_modalities", [data.modalidade]);
      if (!regionalPriority && uf) q = q.eq("state_uf", uf);
      if (!regionalPriority && bairro) q = q.ilike("neighborhood", `%${bairro}%`);
      if (!regionalPriority && city) q = q.ilike("city", `%${city}%`);
      if (!regionalPriority && region) q = q.ilike("region", `%${region}%`);
      const { data: rows, error } = await q.range(pageOffset, pageOffset + limit - 1);
      if (error) {
        console.error("listApprovedTechnicians", error);
        throw new Error("Não foi possível carregar os técnicos.");
      }
      return rows ?? [];
    };
    // A municipality may be covered by someone based in another city or UF.
    // Query coverage IDs in the database, not by scanning the national catalog.
    const loadCoveragePage = async (pageOffset: number, limit: number) => {
      if (!coverageCityIds.length) return [];
      let q = publicClient().from("technicians").select(COLUMNS)
        .eq("status", "aprovado")
        .overlaps("coverage_city_ids", coverageCityIds)
        .order("created_at", { ascending: false })
        .order("id", { ascending: true });
      if (category) q = q.contains("specialties", [category]);
      if (data.servico) q = q.contains("service_slugs", [data.servico]);
      if (data.modalidade) q = q.contains("service_modalities", [data.modalidade]);
      const { data: rows, error } = await q.range(pageOffset, pageOffset + limit - 1);
      if (error) throw new Error("Não foi possível consultar a cobertura municipal.");
      return rows ?? [];
    };
    // Both sources must be consolidated, moderated and ranked BEFORE the
    // display page is selected, even without a regional hint. A national
    // pre-paginated slice can hide a priority profile or yield a false empty page.
    const adminFilters = {
      ...(category ? { category } : {}),
      ...(data.servico ? { service: data.servico } : {}),
      ...(!regionalPriority && (uf || (cityCoverageSearch && verifiedCityStates.size === 1))
        ? { uf: uf || [...verifiedCityStates][0] } : {}),
      ...(!regionalPriority && city ? { city } : {}),
      ...(!regionalPriority && region ? { region } : {}),
      ...(!regionalPriority && bairro ? { neighborhood: bairro } : {}),
    };
    const [rows, adminPublished, coveredRows] = await Promise.all([
      collectPublicDirectoryPages(loadApprovedPage, PUBLIC_BATCH, DIRECTORY_CEILING),
      collectPublicDirectoryPages(
        (pageOffset, limit) => listAdminPublished({ ...adminFilters, offset: pageOffset, limit, hydrateCoverage: false }),
        ADMIN_BATCH, DIRECTORY_CEILING,
      ),
      cityCoverageSearch && coverageCityIds.length
        ? collectPublicDirectoryPages(loadCoveragePage, PUBLIC_BATCH, DIRECTORY_CEILING)
        : Promise.resolve([]),
    ]);
    const candidates = [...new Map([...rows, ...coveredRows].map(row => [row.id, row] as const)).values()];
    const eligible = await readPublicEligibleRows(publicClient() as unknown as PublicEligibilityRpc,
      cityCoverageSearch ? candidates.filter(matchesCityCoverage) : candidates);
    const published = await withPioneerBadges(await withOnlineStatus(eligible.map(row => ({ ...sanitizePublicTechnician(row), service_modalities: declaredServiceModalities(row.service_modalities) }))));
    // The administrative RPC applies separate UF/city predicates. Recheck the
    // actual IBGE pair and declared coverage to exclude cross-state homonyms.
    const administrative = filterDeclaredServiceModalities(cityCoverageSearch ? adminPublished.filter(matchesCityCoverage) : adminPublished, data.modalidade);
    const seen = new Set<string>();
    let unified = await withCoverageCities(filterDeclaredServiceModalities([...published, ...administrative], data.modalidade).filter(row => {
      if (seen.has(row.id)) return false;
      seen.add(row.id);
      return true;
    }));
    if (cityCoverageSearch) rankingArea = { uf, cidade: data.cidade, bairro: data.bairro };
    // National mode never receives a regional referral boost. Resolve declared
    // coverage before applying the time-limited highlight to directory cards.
    rankingArea ??= { uf: "", cidade: "", bairro: "" };
    if (rankingArea.uf || rankingArea.cidade) {
      rankingArea = { ...rankingArea, operational: true, modalidade: data.modalidade };
      unified = await withOperationalCoverage(unified, rankingArea, targetMunicipality);
    }
    unified = await withReferralHighlights(unified, rankingArea);
    return publicDirectoryPage(rankTechniciansByDeclaredArea(unified, rankingArea), data.pagina);
  });

export const getApprovedTechnician = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().min(1).max(96) }).parse(d))
  .handler(async ({ data }): Promise<PublicTechnician | null> => {
    setResponseHeader("Cache-Control", "no-store");
    const isUuid = isValidTechnicianId(data.id);
    if (!isUuid && !isValidTechnicianSlug(data.id)) return null;
    if (/^tecnico-[a-f0-9]{32}$/.test(data.id)) {
      return (await listAdminPublished({ slug: data.id }))[0] ?? null;
    }
    const lookupColumn = isUuid ? "id" : "public_slug";
    const { data: row, error } = await publicClient()
      .from("technicians")
      .select(COLUMNS)
      .eq("status", "aprovado")
      .eq(lookupColumn, data.id.toLowerCase())
      .maybeSingle();
    // A failed database lookup must never be mistaken for an unpublished profile.
    // A genuine no-match is { data: null, error: null } from maybeSingle().
    if (error) {
      console.error("getApprovedTechnician lookup failed", error.code ?? "unknown");
      throw new Error("Não foi possível consultar o perfil do técnico.");
    }
    if (!row) return null;
    const eligible = await readPublicEligibleRows(publicClient() as unknown as PublicEligibilityRpc, [row]);
    if (!eligible.length) return null; // Suspended/banned/not eligible => real 404 in route loader.
    const profile = (await withCoverageCities(await withReferralHighlights(await withPioneerBadges(await withOnlineStatus([{ ...sanitizePublicTechnician(eligible[0]!), service_modalities: declaredServiceModalities(eligible[0]!.service_modalities) }])))))[0];
    if (!profile) return null;
    // Off by default until the optional public RPC is approved and installed.
    // This server-only opt-in never bypasses the existing eligibility check.
    if (process.env["EUT_PUBLIC_TECHNICIAN_OPERATIONS_ENABLED"] !== "true") {
      return { ...profile, operations: null };
    }
    // Project a strict allowlist; never forward unvalidated RPC JSON to the browser.
    const { data: operations, error: operationsError } = await (publicClient() as unknown as SupabaseClient)
      .rpc("eut_public_technician_operations", { _technician_id: profile.id });
    if (operationsError) {
      console.warn("public operational profile unavailable", operationsError.code ?? "unknown");
    }
    const permitted = operationsError ? null : technicianOperationsSchema.safeParse(operations);
    const validCities = profile.coverage_city_ids ?? [];
    const projected = permitted && permitted.success &&
      [...permitted.data.free_city_ids, ...permitted.data.paid_city_ids].every(id => validCities.includes(id))
      ? permitted.data : null;
    return { ...profile, operations: projected };
  });
