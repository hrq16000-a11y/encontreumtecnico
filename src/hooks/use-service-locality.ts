import { useEffect, useMemo, useState } from "react";
import { useRegionalSuggestion } from "@/hooks/use-regional-suggestion";
import { useMunicipalities } from "@/hooks/use-municipalities";
import {
  readServiceLocality,
  resolveCanonicalServiceLocality,
  SERVICE_LOCALITY_CHANGED,
  type ServiceLocality,
} from "@/lib/service-locality";

/** Explicit choice wins; IP is only exposed after official municipality/UF validation. */
export function useServiceLocality() {
  const { area, loading } = useRegionalSuggestion();
  const [chosen, setChosen] = useState<ServiceLocality | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const update = () => setChosen(readServiceLocality());
    update();
    setReady(true);
    window.addEventListener(SERVICE_LOCALITY_CHANGED, update);
    return () => window.removeEventListener(SERVICE_LOCALITY_CHANGED, update);
  }, []);

  const candidate = ready ? chosen ?? area : null;
  const { cities, loading: catalogLoading } = useMunicipalities(candidate?.uf ?? "");
  const verified = useMemo(
    () => candidate ? resolveCanonicalServiceLocality(candidate, cities) : null,
    [candidate?.city, candidate?.uf, candidate?.source, candidate?.neighborhood, cities],
  );

  return {
    area: verified,
    loading: !ready || (!chosen && loading) || Boolean(candidate && catalogLoading),
  };
}
