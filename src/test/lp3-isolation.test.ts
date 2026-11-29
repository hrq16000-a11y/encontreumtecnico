import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { buildPublicSitemapXml } from "@/lib/public-sitemap";
import { isStandaloneVisualRoute } from "@/lib/shared-shell-routing";
const read = (p: string) => readFileSync(p, "utf8");
describe("LP3 frozen home snapshot", () => {
  it("owns presentation, canonical and indexable route", () => {
    const route = read("src/routes/lp3.tsx");
    expect(route).toContain('createFileRoute("/lp3")');
    expect(route).toContain('href: SITE + "/lp3"');
    expect(route).toContain('content: "index, follow"');
    expect(route).toContain('from "@/components/lp3/home-rich"');
    expect(route).not.toContain('from "./index"');
    expect(route).toContain('UiTextDraft("lp3-home"');
    expect(isStandaloneVisualRoute("/lp3")).toBe(true);
    expect(isStandaloneVisualRoute("/")).toBe(false);
    expect(buildPublicSitemapXml([])).toContain("<loc>https://www.encontreumtecnico.com.br/lp3</loc>");
  });
});
