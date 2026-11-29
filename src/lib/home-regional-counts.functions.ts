import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { getPublicGraphSnapshot } from "@/lib/public-seo-graph.functions";
import { homeRegionalCounts } from "@/lib/home-regional-counts";
import { BRAZIL_STATES } from "@/lib/service-taxonomy";

/** Home-only, read-only aggregate. Never return profile records or contact data. */
export const getHomeRegionalCounts = createServerFn({ method: "GET" })
  .inputValidator((input) => z.object({
    uf: z.string().refine(value => BRAZIL_STATES.some(code => code === value)),
    city: z.string().max(75).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  }).parse(input))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    return homeRegionalCounts(await getPublicGraphSnapshot(), data.uf, data.city);
  });
