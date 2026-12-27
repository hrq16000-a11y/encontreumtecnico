import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, setResponseHeader } from "@tanstack/react-start/server";
import { parseVercelRegion, type RegionalSuggestion } from "./regional-suggestion";
import { resolveCoreRegionalSuggestion } from "./core-location.server";

/** Request-scoped Vercel IP geolocation. Return city/UF only.
 * No raw IP, precise coordinates, operator, postcode or database write.
 */
export const getRegionalHint = createServerFn({ method: "GET" })
  .handler(async (): Promise<RegionalSuggestion | null> => {
    setResponseHeader("Cache-Control", "private, no-store");
    const hint = parseVercelRegion({
      country: getRequestHeader("x-vercel-ip-country") ?? null,
      state: getRequestHeader("x-vercel-ip-country-region") ?? null,
      city: getRequestHeader("x-vercel-ip-city") ?? null,
    });
    if (!hint) return null;
    // Central IBGE validation is optional; the existing local catalogue remains the fallback.
    return await resolveCoreRegionalSuggestion(hint) ?? hint;
  });
