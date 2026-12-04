import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  SOUTH_FIELD_SERVICE_RECRUITMENT, SOUTH_FIELD_SERVICE_RECRUITMENT_COUNT,
  filterFieldServiceMunicipalities,
} from "./field-service-recruitment";

describe("prioridades de recrutamento Field Service Sul", () => {
  it("valida 297 IDs, nomes e UFs no catálogo municipal versionado", () => {
    const lines = readFileSync(resolve(process.cwd(), "data/municipios-ibge-20261110.csv"), "utf8")
      .trim().split(/\r?\n/).slice(1);
    const catalog = new Map(lines.map(line => {
      const [id, name, uf] = line.split(",");
      return [Number(id), { name, uf }] as const;
    }));
    expect(SOUTH_FIELD_SERVICE_RECRUITMENT.map(g => [g.uf, g.municipalities.length]))
      .toEqual([["PR", 90], ["SC", 97], ["RS", 110]]);
    expect(SOUTH_FIELD_SERVICE_RECRUITMENT_COUNT).toBe(297);
    const ids = SOUTH_FIELD_SERVICE_RECRUITMENT.flatMap(group => group.municipalities.map(row => {
      expect(catalog.get(row.ibgeId)).toEqual({ name: row.city, uf: group.uf });
      return row.ibgeId;
    }));
    expect(new Set(ids).size).toBe(297);
    expect(ids.filter(id => id === 4213609)).toHaveLength(1);
  });

  it("usa o nome oficial e aceita a grafia popular na pesquisa", () => {
    const sc = SOUTH_FIELD_SERVICE_RECRUITMENT.find(g => g.uf === "SC")!;
    const rs = SOUTH_FIELD_SERVICE_RECRUITMENT.find(g => g.uf === "RS")!;
    expect(filterFieldServiceMunicipalities(sc, "picarras")).toEqual([{ ibgeId: 4212809, city: "Balneário Piçarras" }]);
    expect(filterFieldServiceMunicipalities(sc, "herval d’Oeste")).toEqual([{ ibgeId: 4206702, city: "Herval d'Oeste" }]);
    expect(filterFieldServiceMunicipalities(rs, "santana do livramento")).toEqual([{ ibgeId: 4317103, city: "Sant'Ana do Livramento" }]);
    expect(filterFieldServiceMunicipalities(sc, "cidade inexistente")).toEqual([]);
  });
});
