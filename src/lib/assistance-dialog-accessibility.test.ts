// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { assistanceTabStops, isolateAssistanceBackground, restoreAssistanceFocus } from "./assistance-dialog-accessibility";

afterEach(() => { document.body.innerHTML = ""; });

describe("Acessibilidade do funil oficial", () => {
  it("isola ramos vizinhos inclusive novos, preserva inert preexistente e restaura ao fechar", async () => {
    document.body.innerHTML = '<main><button>Origem</button></main><div inert>Anterior</div><div id="root"><button>Vizinho</button><div id="overlay"><section role="dialog"><button>Fechar</button></section></div></div>';
    const overlay = document.querySelector<HTMLElement>("#overlay")!;
    const cleanup = isolateAssistanceBackground(overlay);
    try {
      expect(document.querySelector("main")?.hasAttribute("inert")).toBe(true);
      expect(overlay.parentElement?.firstElementChild?.hasAttribute("inert")).toBe(true);
      expect(overlay.closest("[inert]")).toBeNull();
      const late = document.createElement("aside");
      document.body.append(late);
      await Promise.resolve();
      expect(late.hasAttribute("inert")).toBe(true);
    } finally { cleanup(); }
    expect(document.querySelector("main")?.hasAttribute("inert")).toBe(false);
    expect(document.querySelector("div[inert]")?.textContent).toBe("Anterior");
    expect(document.querySelector("aside")?.hasAttribute("inert")).toBe(false);
  });
  it("inclui resumo nativo, exclui ancestrais ocultos e conteúdo de detalhes fechado", () => {
    document.body.innerHTML = '<section><button id="close">Fechar</button><details><summary id="summary">Mais</summary><button id="inside">Oculto</button></details><div style="display:none"><button>Oculto</button></div><fieldset disabled><button>Desativado</button></fieldset><button tabindex="-1">Programático</button><input id="last"></section>';
    const dialog = document.querySelector("section")!;
    expect(assistanceTabStops(dialog).map(el => el.id)).toEqual(["close", "summary", "last"]);
    dialog.querySelector("details")!.open = true;
    expect(assistanceTabStops(dialog).map(el => el.id)).toEqual(["close", "summary", "inside", "last"]);
  });
  it("retorna foco ao elemento real ou ao landmark sem deixar tabindex residual", () => {
    document.body.innerHTML = '<main><button id="origin">Origem</button><button id="hidden" hidden>Oculto</button></main>';
    const origin = document.querySelector<HTMLElement>("#origin")!;
    restoreAssistanceFocus(origin, null);
    expect(document.activeElement).toBe(origin);
    origin.remove();
    restoreAssistanceFocus(origin, document.querySelector<HTMLElement>("#hidden"));
    expect(document.activeElement).toBe(document.querySelector("main"));
    expect(document.querySelector("main")?.hasAttribute("tabindex")).toBe(false);
  });
});
