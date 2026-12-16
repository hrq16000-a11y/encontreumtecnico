import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(path, "utf8");

describe("Official directory and profile: stable motion targets", () => {
  it("keeps the historical lift elsewhere but fixes official card/section geometry", () => {
    const styles = read("src/styles.css");
    expect(styles).toContain(".eut-card-lift:hover {");
    expect(styles).toMatch(/\[data-eut-directory-motion="card"\]\.eut-card-lift:hover,\s*\[data-eut-profile-motion="section"\]\.eut-card-lift:hover\s*\{\s*transform: none;/);
    expect(styles).toContain('[data-eut-directory-motion="card"]:hover [data-eut-directory-motion-arrow]');
    expect(styles).toContain('[data-eut-profile-motion="service"]:hover [data-eut-profile-motion-arrow]');
  });

  it("never uses unguarded Tailwind individual translates on profile targets or the directory CTA", () => {
    const card = read("src/components/technician-search-card.tsx");
    const profile = read("src/components/public-technician-profile.tsx");
    expect(card).not.toContain("group-hover:translate-x-0.5");
    expect(profile).not.toContain("hover:-translate-y-0.5");
    expect(profile).toContain("motion-safe:group-hover:translate-x-0.5");
    for (const path of ["src/routes/lp2/index.tsx", "src/routes/lp2/route.tsx", "src/routes/lp3.tsx", "src/routes/lp4.tsx"]) {
      expect(read(path)).not.toMatch(/data-eut-(directory|profile)-motion/);
    }
  });
});
