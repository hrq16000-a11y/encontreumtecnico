import { beforeEach, describe, expect, it } from "vitest";
import { clearUiTextDraft, readUiTextDraft, saveUiTextDraft } from "./unsent-ui-draft";
beforeEach(() => sessionStorage.clear());
describe("navigation draft for non-sensitive search fields", () => {
  it("restores city and specialty when revisiting Home on the same tab", () => {
    saveUiTextDraft("home", { specialty:"Redes", city:"Curitiba", uf:"PR", neighborhood:"Centro" }, sessionStorage, 100000);
    expect(readUiTextDraft("home", sessionStorage, 100000)).toEqual({specialty:"Redes",city:"Curitiba",uf:"PR",neighborhood:"Centro"});
    expect(readUiTextDraft("problem", sessionStorage, 100000)).toBeNull();
  });
  it("keeps Home2 and LP2 gallery separate from Home1 on a fast route switch", () => {
    saveUiTextDraft("home2", { query: "redes", city: "Curitiba" }, sessionStorage, 100000);
    saveUiTextDraft("lp2-gallery", { query: "notebook", city: "Pinhais", uf: "PR", sort: "complete" }, sessionStorage, 100000);
    expect(readUiTextDraft("home2", sessionStorage, 100000)?.["city"]).toBe("Curitiba");
    expect(readUiTextDraft("lp2-gallery", sessionStorage, 100000)?.["sort"]).toBe("complete");
    expect(readUiTextDraft("home", sessionStorage, 100000)).toBeNull();
    expect(readUiTextDraft("home2", sessionStorage, 100000 + 46 * 60 * 1000)).toBeNull();
  });
  it("keeps LP3 home and problem drafts separate", () => {
    saveUiTextDraft("lp3-home", { city: "Curitiba" }, sessionStorage);
    saveUiTextDraft("lp3-problem", { description: "Wi-Fi" }, sessionStorage);
    expect(readUiTextDraft("home", sessionStorage)).toBeNull();
    expect(readUiTextDraft("problem", sessionStorage)).toBeNull();
    expect(readUiTextDraft("lp3-home", sessionStorage)?.["city"]).toBe("Curitiba");
  });
  it("keeps LP4 canonical search separate from all prior Homes", () => {
    saveUiTextDraft("lp4-search", {specialty:"redes", uf:"PR", municipality:"4106902"}, sessionStorage);
    expect(readUiTextDraft("lp4-search", sessionStorage)).toEqual({specialty:"redes", uf:"PR", municipality:"4106902"});
    for (const slot of ["home", "lp3-home", "lp2-home", "problem"] as const) expect(readUiTextDraft(slot, sessionStorage)).toBeNull();
  });
  it("never stores huge data and expires after 45 minutes", () => {
    expect(saveUiTextDraft("problem", { description: "a".repeat(4000) }, sessionStorage)).toBe(false);
    saveUiTextDraft("problem", { description: "Meu notebook não liga" }, sessionStorage, 100000);
    expect(readUiTextDraft("problem", sessionStorage, 100000 + 46 * 60 * 1000)).toBeNull();
  });
  it("clears only the selected route's draft", () => {
    saveUiTextDraft("home", { city: "Pinhais" }, sessionStorage);
    saveUiTextDraft("lp2-home", { city: "Curitiba" }, sessionStorage);
    clearUiTextDraft("home", sessionStorage);
    expect(readUiTextDraft("home", sessionStorage)).toBeNull();
    expect(readUiTextDraft("lp2-home", sessionStorage)?.["city"]).toBe("Curitiba");
  });
});
