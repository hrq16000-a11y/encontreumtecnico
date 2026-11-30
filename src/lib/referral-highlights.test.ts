import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { rankTechniciansByDeclaredArea } from "./technician-local-ranking";

const sql = readFileSync("docs/sql/eut-public-referral-highlights-20261110.sql", "utf8");
const migration = readFileSync("supabase/migrations/20261130120000_eut_referral_benefits_3_7_1.sql", "utf8");
const dashboardMigration = readFileSync("supabase/migrations/20261130143000_eut_referral_dashboard_metrics_20261130.sql", "utf8");
const inviteRoute = readFileSync("src/routes/convite.$codigo.tsx", "utf8");

describe("destaque por indicações confirmadas, sem comissão financeira", () => {
  it("retorna somente IDs públicos aprovados, nunca relações pessoais", () => {
    for (const item of [
      "RETURNS TABLE (technician_id uuid)",
      "cardinality(_technician_ids) BETWEEN 1 AND 200",
      "inviter.id = ANY(_technician_ids)",
      "inviter.status = 'aprovado'",
      "invited.status = 'aprovado'",
      "attribution.inviter_user_id <> attribution.invited_user_id",
      "HAVING count(DISTINCT invited.id) >= 2",
      "REVOKE ALL ON FUNCTION",
    ]) expect(sql).toContain(item);
    expect(sql).not.toMatch(/\b(?:RETURN|SELECT)\b[^\n]*\b(?:password|phone|email|invited_user_id)\b/i);
  });
  it("implementa o ledger privado 3/7/1 com corte temporal e preservação legada", () => {
    for (const item of [
      "public.eut_referral_benefits",
      "public.eut_referral_benefit_events",
      "interval '7 days'",
      "interval '24 hours'",
      "v_groups := v_confirmed / 3",
      "benefit_type = 'legacy_preserved'",
      "HAVING count(DISTINCT invited.id) >= 2",
      "eut_visibility.eut_public_technician_eligible",
      "ON CONFLICT (beneficiary_user_id, benefit_type, sequence_number) DO NOTHING",
      "REVOKE ALL ON TABLE public.eut_referral_benefits",
      "GRANT EXECUTE ON FUNCTION public.eut_public_referral_highlights(uuid[]) TO anon, authenticated, service_role",
      "LANGUAGE sql",
      "STABLE",
      "never by anonymous visitors",
      "public.eut_process_referral_benefits()",
      "eut-referral-benefit-activation",
      "cron.schedule",
    ]) expect(migration).toContain(item);
    expect(migration).not.toMatch(/GRANT\s+(?:SELECT|INSERT|UPDATE|DELETE|ALL)\s+ON\s+TABLE\s+public\.eut_referral_benefits\s+TO\s+(?:anon|authenticated)/i);
  });

  it("registra visitas somente após consentimento e sem identificadores pessoais", () => {
    for (const item of [
      "public.eut_technician_invite_clicks",
      "visitor_hash",
      "md5(_visitor_token::text",
      "ON CONFLICT (inviter_user_id, clicked_on, visitor_hash) DO NOTHING",
      "eut_record_technician_invite_click",
      "RETURN true",
      "REVOKE ALL ON TABLE public.eut_technician_invite_clicks",
      "GRANT EXECUTE ON FUNCTION public.eut_record_technician_invite_click(text, uuid) TO anon, authenticated",
      "invite_clicks_30d",
      "interval '30 days'",
      "eut-referral-click-retention",
      "90 days",
      "pg_advisory_xact_lock",
      "v_daily_count >= 10000",
    ]) expect(dashboardMigration).toContain(item);
    expect(inviteRoute).toContain("if (!discoveryAnalyticsAllowed()) {");
    expect(inviteRoute).toContain("localStorage.removeItem(visitorKey)");
    expect(inviteRoute).toContain("localStorage.setItem(visitorKey, visitorToken)");
    const tableDefinition = dashboardMigration.slice(
      dashboardMigration.indexOf("CREATE TABLE IF NOT EXISTS public.eut_technician_invite_clicks"),
      dashboardMigration.indexOf("CREATE INDEX IF NOT EXISTS eut_technician_invite_clicks_owner_time_idx"),
    );
    expect(tableDefinition).not.toMatch(/ip_address|user_agent|phone|email/i);
  });

  it("prioriza primeiro bairro e município, mesmo com selo de indicação", () => {
    const base = { city: "Tubarão", state_uf: "SC", neighborhood: "Centro",
      online_now: false, pioneer_bronze: false };
    const results = rankTechniciansByDeclaredArea([
      { ...base, id: "far", city: "Curitiba", state_uf: "PR", referral_highlight: true },
      { ...base, id: "near", referral_highlight: false },
    ], { uf: "SC", cidade: "Tubarão", bairro: "Centro" });
    expect(results.map(p=>p.id)).toEqual(["near","far"]);
  });
  it("não aplica destaque regional em busca nacional nem fora da UF", () => {
    const candidates = [
      { id: "plain", city: "Joinville", state_uf: "SC", neighborhood: null,
        online_now: false, pioneer_bronze: false, referral_highlight: false },
      { id: "foreign-featured", city: "Maringá", state_uf: "PR", neighborhood: null,
        online_now: false, pioneer_bronze: false, referral_highlight: true },
    ];
    expect(rankTechniciansByDeclaredArea(candidates, { uf: "", cidade: "", bairro: "" }).map(p => p.id))
      .toEqual(["plain", "foreign-featured"]);
    expect(rankTechniciansByDeclaredArea(candidates, { uf: "SC", cidade: "Tubarão", bairro: "" }).map(p => p.id))
      .toEqual(["plain", "foreign-featured"]);
  });
  it("usa destaque como desempate, nunca antes da disponibilidade online", () => {
    const base = { city: "Tubarão", state_uf: "SC", neighborhood: "Centro",
      pioneer_bronze: false };
    const results = rankTechniciansByDeclaredArea([
      { ...base, id: "featured-offline", online_now: false, referral_highlight: true },
      { ...base, id: "online", online_now: true, referral_highlight: false },
      { ...base, id: "plain-offline", online_now: false, referral_highlight: false },
    ], { uf: "SC", cidade: "Tubarão", bairro: "Centro" });
    expect(results.map(p=>p.id)).toEqual(["online","featured-offline","plain-offline"]);
  });
});
