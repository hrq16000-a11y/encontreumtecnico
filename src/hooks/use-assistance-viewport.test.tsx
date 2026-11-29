// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { assistanceViewport, useAssistanceViewport } from "./use-assistance-viewport";

const layout = { width: 390, height: 844, expandedHeight: 844 };
const view = { width:390, height:844, offsetTop:0, offsetLeft:0, scale:1 };
const original = Object.getOwnPropertyDescriptors(window);
function metrics(width: number, height: number) {
  Object.defineProperty(window, "innerWidth", {value:width, configurable:true});
  Object.defineProperty(window, "innerHeight", {value:height, configurable:true});
}
function mockViewport() {
  const viewport = Object.assign(new EventTarget(), view);
  Object.defineProperty(window, "visualViewport", {value:viewport, configurable:true});
  let callback: FrameRequestCallback | null = null;
  vi.spyOn(window, "requestAnimationFrame").mockImplementation(fn => { callback = fn; return 1; });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => { callback = null; });
  const flush = () => act(() => { const fn = callback; callback = null; fn?.(0); });
  return { viewport, flush };
}
function Fixture({ active = true }: {active?:boolean}) {
  const ref = useRef<HTMLDivElement>(null);
  useAssistanceViewport(active, ref);
  return <div ref={ref} data-testid="overlay"><section role="dialog">
    <button>Fechar</button><div data-assistance-scroll data-testid="inner">
      <textarea aria-label="Problema" /><input aria-label="WhatsApp" type="tel" />
      <div data-assistance-actions><button>Continuar</button></div>
    </div>
  </section></div>;
}
function rect(top:number, bottom:number): DOMRect {
  return { x:0,y:top,top,bottom,left:0,right:300,width:300,height:bottom-top,toJSON:()=>({}) };
}
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  for (const key of ["innerWidth","innerHeight","visualViewport"] as const) {
    const descriptor = original[key];
    if (descriptor) Object.defineProperty(window,key,descriptor);
    else Reflect.deleteProperty(window,key);
  }
});
describe("H5F: área visível do atendimento", () => {
  it("acompanha o teclado móvel e o deslocamento visual, sem confundir zoom com teclado", () => {
    expect(assistanceViewport(view, layout, false)).toEqual({top:0,left:0,width:390,height:844,keyboard:false});
    expect(assistanceViewport({...view,height:380,offsetTop:54},layout,true)).toEqual({top:54,left:0,width:390,height:380,keyboard:true});
    expect(assistanceViewport({...view,height:380,scale:1.5},layout,true)).toBeNull();
    expect(assistanceViewport({...view,height:0},layout,true)).toBeNull();
    expect(assistanceViewport(null,layout,true)).toBeNull();
  });
  it("mantém modal de desktop/tablet em repouso; teclado em tablet e layout redimensionado recebem a área útil", () => {
    for (const width of [768,1440]) {
      expect(assistanceViewport({...view,width},{...layout,width},false)).toBeNull();
    }
    expect(assistanceViewport({...view,width:768,height:370},{...layout,width:768,height:370},true)?.keyboard).toBe(true);
  });
  it("redimensiona sem desmontar campos, revela somente no scroll interno e restaura ao fechar teclado", () => {
    metrics(390,844);
    const {viewport,flush}=mockViewport();
    render(<Fixture />);
    const overlay=screen.getByTestId("overlay");
    const inner=screen.getByTestId("inner");
    const problem=screen.getByRole("textbox",{name:"Problema"}) as HTMLTextAreaElement;
    const whatsapp=screen.getByRole("textbox",{name:"WhatsApp"}) as HTMLInputElement;
    expect(overlay.style.height).toBe("844px");
    const outside = document.documentElement.scrollTop;
    vi.spyOn(inner,"getBoundingClientRect").mockReturnValue(rect(56,360));
    vi.spyOn(whatsapp,"getBoundingClientRect").mockReturnValue(rect(475,519));
    problem.value="Rascunho preservado";
    act(()=>whatsapp.focus());
    viewport.height=380; viewport.offsetTop=24;
    act(()=>viewport.dispatchEvent(new Event("resize")));
    flush();
    expect(overlay.style.top).toBe("24px");
    expect(overlay.style.height).toBe("380px");
    expect(overlay.dataset["keyboardOpen"]).toBe("true");
    expect(inner.scrollTop).toBeGreaterThan(0);
    expect(document.documentElement.scrollTop).toBe(outside);
    expect(problem.value).toBe("Rascunho preservado");
    expect(screen.getByRole("button",{name:"Continuar"})).toBeTruthy();
    act(()=>screen.getByRole("button",{name:"Continuar"}).focus()); flush();
    expect(overlay.dataset["keyboardOpen"]).toBe("true");
    viewport.height=844; viewport.offsetTop=0;
    act(()=>viewport.dispatchEvent(new Event("resize"))); flush();
    expect(overlay.style.height).toBe("844px");
    expect(overlay.dataset["keyboardOpen"]).toBe("false");
    expect(document.activeElement).toBe(screen.getByRole("button",{name:"Continuar"}));
  });
  it("não instala listeners na superfície congelada e limpa estilos/listeners na desativação", () => {
    metrics(390,844);
    const {viewport,flush}=mockViewport();
    const add=vi.spyOn(viewport,"addEventListener");
    const remove=vi.spyOn(viewport,"removeEventListener");
    const {rerender}=render(<Fixture active={false} />);
    const overlay=screen.getByTestId("overlay");
    expect(add).not.toHaveBeenCalled();
    rerender(<Fixture />);
    expect(add).toHaveBeenCalledTimes(2);
    expect(overlay.style.height).toBe("844px");
    rerender(<Fixture active={false} />);
    expect(remove).toHaveBeenCalledTimes(2);
    expect(overlay.style.height).toBe("");
    expect(overlay.dataset["keyboardOpen"]).toBeUndefined();
    viewport.height=300;
    act(()=>viewport.dispatchEvent(new Event("resize"))); flush();
    expect(overlay.style.height).toBe("");
  });
});
