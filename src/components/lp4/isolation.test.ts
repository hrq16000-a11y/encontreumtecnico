import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PUBLIC_PATHS, buildPublicSitemapXml } from "@/lib/public-sitemap";
import { isStandaloneVisualRoute } from "@/lib/shared-shell-routing";

describe("LP4 experimental publication contract", () => {
  it("owns a canonical noindex route with an independent social image", () => {
    const route = readFileSync("src/routes/lp4.tsx", "utf8");
    expect(route).toContain('createFileRoute("/lp4")');
    expect(route).toContain('name: "robots", content: "noindex, follow"');
    expect(route).toContain('rel: "canonical", href: `${SITE}/lp4`');
    expect(route).toContain('/lp4-assets/social-preview.jpg');
    expect(route).toContain('"@type": "WebPage"');
    expect(route).toContain('url: `${SITE}/lp4`');
    expect(route).not.toContain('"@type": "FAQPage"');
    expect(route).not.toContain('"@type": "Offer"');
    expect(existsSync("public/lp4-assets/social-preview.jpg")).toBe(true);
    expect(PUBLIC_PATHS).not.toContain("/lp4");
    expect(buildPublicSitemapXml([])).not.toContain("/lp4</loc>");
    expect(isStandaloneVisualRoute("/lp4")).toBe(true);
    expect(isStandaloneVisualRoute("/lp4/extra")).toBe(false);
    expect(isStandaloneVisualRoute("/")).toBe(false);
  });
  it("does not import frozen homes or publish contact data, fake availability or duplicate intake", () => {
    const home = readFileSync("src/components/lp4/home.tsx", "utf8");
    const shell = readFileSync("src/components/lp4/shell.tsx", "utf8");
    const css = readFileSync("src/components/lp4/theme.css", "utf8");
    expect(home).toContain('helpRef.current?.open()');
    expect(shell).toContain('wrapIntake=');
    expect(shell).toContain('<FreeSearchHelp showTrigger={false}');
    expect(shell).toContain('<CookieNotice');
    expect(home + shell).not.toMatch(/@\/components\/lp[23]\/|src\/routes\/index|wa\.me|mailto:|tel:|Ping Soluções|cadastro verificado individualmente/i);
    expect(css).not.toContain("transition: all");
    expect(css).toContain(".lp4-theme");
  });
});
