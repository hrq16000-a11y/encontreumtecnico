import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { withDeadline } from "@/lib/with-deadline";
import type { LocalityOption } from "@/lib/service-locality";

const MUNICIPALITY_LOOKUP_DEADLINE_MS = 8_000;

/** Loaded only in a voluntary correction editor, never in the primary search.
 * Reuse the existing public IBGE catalogue, not a new geocoding provider. */
let pending: Promise<LocalityOption[]> | undefined;
async function loadNationalMunicipalities() {
  const rows: LocalityOption[] = [];
  const size = 1000;
  for (let page = 0; page < 7; page++) {
    const { data, error } = await supabase.from("eut_ibge_municipalities").select("id,name,uf")
      .order("id").range(page * size, (page + 1) * size - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data ?? []).length < size) return rows;
  }
  throw new Error("Municipal catalogue requires pagination update");
}
export function useNationalMunicipalities(enabled = true) {
  const [items, setItems] = useState<LocalityOption[]>([]);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setLoading(true); setError(false);
    pending ??= withDeadline(
      loadNationalMunicipalities(),
      MUNICIPALITY_LOOKUP_DEADLINE_MS,
      "National municipality lookup exceeded its deadline",
    ).catch(error => { pending = undefined; throw error; });
    void pending.then(rows => { if (active) { setItems(rows); setLoading(false); } })
      .catch(() => { if (active) { setError(true); setLoading(false); } });
    return () => { active = false; };
  }, [revision, enabled]);
  return { items: enabled ? items : [], error: enabled && error, loading: enabled && loading, retry: () => setRevision(value => value + 1) };
}
