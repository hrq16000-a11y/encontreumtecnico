import { useEffect, useState } from "react";
import { useRegionalSuggestion } from "@/hooks/use-regional-suggestion";
import { readServiceLocality, SERVICE_LOCALITY_CHANGED, type ServiceLocality } from "@/lib/service-locality";

/** Shared customer-request locality; explicit correction has priority over approximate IP. */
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
  return { area: ready ? chosen ?? area : null, loading: !ready || (!chosen && loading) };
}
