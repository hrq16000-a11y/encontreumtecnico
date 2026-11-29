const { chromium } = require('playwright');
const assert=require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const FIXTURE = "import React,{useEffect,useRef,useState} from \"react\";\nimport {createRoot} from \"react-dom/client\";\nimport {useAssistanceViewport} from \"../src/hooks/use-assistance-viewport\";\nimport \"../src/styles.css\";\nimport {isolateAssistanceBackground,assistanceTabStops,restoreAssistanceFocus} from \"../src/lib/assistance-dialog-accessibility\";\nfunction Fixture(){\n const ref=useRef<HTMLDivElement>(null); const opener=useRef<HTMLButtonElement>(null); const [open,setOpen]=useState(true); const [choices,setChoices]=useState(false);\n useAssistanceViewport(open,ref);\n useEffect(()=>{if(!open)return;const previous=document.body.style.overflow;document.body.style.overflow=\"hidden\";const dialog=ref.current!.querySelector<HTMLElement>(\"[role=dialog]\")!;const release=isolateAssistanceBackground(ref.current!);assistanceTabStops(dialog)[0]?.focus();const key=(event:KeyboardEvent)=>{if(event.key!==\"Tab\")return;const stops=assistanceTabStops(dialog);if(event.shiftKey?document.activeElement===stops[0]:document.activeElement===stops.at(-1)){event.preventDefault();(event.shiftKey?stops.at(-1):stops[0])?.focus();}};window.addEventListener(\"keydown\",key);return()=>{window.removeEventListener(\"keydown\",key);release();document.body.style.overflow=previous;restoreAssistanceFocus(opener.current,null);};},[open]);\n return <><main className=\"p-4\" style={{minHeight:\"150vh\"}}><button ref={opener} onClick={()=>setOpen(true)}>Abrir</button></main>{open&&<div ref={ref} className=\"fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/65 backdrop-blur-[3px] sm:items-center sm:p-4 eut-assistance-viewport\">\n <section role=\"dialog\" aria-label=\"Solicitar atendimento\" className=\"flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-border bg-card shadow-2xl sm:max-w-xl sm:rounded-2xl\">\n <div data-assistance-header className=\"relative shrink-0 bg-gradient-to-r from-brand-navy to-primary px-4 py-3 text-white sm:px-5\">\n <button style={{transition:\"opacity 1s\",animation:\"pulse 1s infinite\",scrollBehavior:\"smooth\"}} className=\"absolute right-3 top-2 h-11 w-11\" onClick={()=>setOpen(false)}>Fechar</button><h2 className=\"pr-12 text-lg font-extrabold leading-tight text-white\">Solicitar atendimento</h2><p data-assistance-subtitle className=\"mt-1 pr-12 text-xs text-white/90\">Descreva o problema; a equipe orientará você.</p></div>\n <div className=\"min-h-0 overflow-y-auto overscroll-contain\" data-assistance-scroll><div className=\"space-y-3 p-4\">\n <h3 className=\"text-lg font-bold\">Onde podemos ajudar e como falar com você?</h3>\n <textarea aria-label=\"Problema\" className=\"min-h-11 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm\" defaultValue=\"Rascunho preservado\" rows={2}/>\n <div className=\"rounded-xl border\" style={{height:176}}>Dados do atendimento</div>\n <div data-searchable-choice className=\"relative min-w-0\"><input role=\"combobox\" aria-label=\"Localidade\" className=\"min-h-11 w-full border px-3 text-sm\" onFocus={()=>setChoices(true)} />{choices&&<div data-choice-suggestions className=\"absolute inset-x-0 top-full z-50 mt-1 rounded-lg border bg-popover\"><p className=\"px-3 pt-2 text-xs\">Selecione uma sugestão</p><div role=\"listbox\" className=\"max-h-56 overflow-y-auto p-1\">{[\"Curitiba/PR\",\"Pinhais/PR\",\"Florianópolis/SC\",\"São Paulo/SP\"].map(x=><div role=\"option\" aria-selected={false} key={x} className=\"min-h-12 px-3 py-2\">{x}</div>)}</div></div>}</div>\n <div className=\"rounded-xl border\" style={{height:112}}>Região do atendimento</div>\n <input aria-label=\"WhatsApp\" type=\"tel\" className=\"min-h-11 w-full border px-3 text-sm\" />\n <div className=\"rounded-xl border\" style={{height:144}}>Consentimento</div>\n <div data-assistance-actions className=\"sticky bottom-0 z-10 flex gap-2 border-t border-border bg-card py-2\"><button className=\"min-h-12\">Voltar</button><button className=\"min-h-12 flex-1\">Continuar</button></div>\n </div></div></section></div>}</>;\n}\ncreateRoot(document.getElementById(\"root\")!).render(<Fixture/>);\n";
const html = '<!doctype html><html lang="pt-BR"><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>H5F fixture</title></head><body><div id="root"></div><script type="module" src="./fixture.tsx"></script></body></html>';
(async()=>{
 const root=process.cwd(), fixtureDir=fs.mkdtempSync(path.join(root,"eut-h5f-fixture-"));
 let browser, server;
 try {
  fs.writeFileSync(path.join(fixtureDir,"index.html"),html);
  fs.writeFileSync(path.join(fixtureDir,"fixture.tsx"),FIXTURE);
  const {createServer}=await import("vite");
  const {default:react}=await import("@vitejs/plugin-react");
  const {default:tailwind}=await import("@tailwindcss/vite");
  server=await createServer({root,configFile:false,plugins:[react(),tailwind()],
    server:{host:"127.0.0.1",port:0},clearScreen:false});
  await server.listen();
  const address=server.httpServer.address();
  const url="http://127.0.0.1:"+address.port+"/"+path.basename(fixtureDir)+"/index.html";
  browser=await chromium.launch({headless:true});
 for(const width of [390,768,1440]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width===390,hasTouch:width<=768,reducedMotion:'reduce'});
  const page=await context.newPage();
  await page.addInitScript(({width})=>{
    const v=Object.assign(new EventTarget(),{width,height:844,offsetTop:0,offsetLeft:0,scale:1});
    Object.defineProperty(window,'visualViewport',{value:v,configurable:true});
  },{width});
  await page.goto(url);
  const dialog=page.getByRole('dialog');await dialog.waitFor();
  let g=await dialog.evaluate(el=>{let r=el.getBoundingClientRect(); return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,viewport:innerHeight,width:innerWidth}});
  assert(g.top>=-1 && g.bottom<=844.5 && g.left>=-1 && g.right<=width+.5,JSON.stringify(g));
  if(width===390) assert(Math.abs(g.bottom-844)<2);
  else assert(Math.abs((g.top+g.bottom)/2-422)<3);
  if(width<=768){
    const field=page.getByRole('combobox',{name:'Localidade'});
    await field.focus();
    await page.evaluate(()=>{Object.assign(window.visualViewport,{height:360,offsetTop:25});window.visualViewport.dispatchEvent(new Event('resize'))});
    await page.waitForFunction(()=>document.querySelector('.eut-assistance-viewport').dataset.keyboardOpen==='true');
    g=await page.evaluate(()=>{
      const q=(s)=>document.querySelector(s), dr=q('[role=dialog]').getBoundingClientRect(), ir=q('[role=combobox]').getBoundingClientRect(), sr=q('[data-assistance-scroll]').getBoundingClientRect(), o=q('[role=option]').getBoundingClientRect();
      return {dialogTop:dr.top,dialogBottom:dr.bottom,inputTop:ir.top,inputBottom:ir.bottom,scrollTop:sr.top,scrollBottom:sr.bottom,optionBottom:o.bottom,actions:getComputedStyle(q('[data-assistance-actions]')).position,options:getComputedStyle(q('[data-choice-suggestions]')).position,font:getComputedStyle(q('[role=combobox]')).fontSize,scrollWidth:document.documentElement.scrollWidth,viewportWidth:innerWidth};
    });
    console.log('KEYBOARD',width,JSON.stringify(g));
    assert(g.dialogTop>=24 && g.dialogBottom<=386,JSON.stringify(g));
    assert(g.inputTop>=g.scrollTop-1 && g.inputBottom<=g.scrollBottom+1,JSON.stringify(g));
    assert(g.optionBottom<=g.scrollBottom+1,JSON.stringify(g));
    assert.equal(g.actions,'static');assert.equal(g.options,'static');assert.equal(g.font,'16px');
    assert(g.scrollWidth<=g.viewportWidth+1);
    await page.getByRole('textbox',{name:'WhatsApp'}).focus();
    await page.waitForFunction(()=>{const el=document.querySelector('[aria-label="WhatsApp"]');const r=el.getBoundingClientRect(),s=el.closest('[data-assistance-scroll]').getBoundingClientRect();return r.top>=s.top-1&&r.bottom<=s.bottom+1;});
    await page.getByRole('button',{name:'Continuar'}).scrollIntoViewIfNeeded();
    assert(await page.getByRole('button',{name:'Continuar'}).evaluate(el=>{let r=el.getBoundingClientRect(),s=el.closest('[data-assistance-scroll]').getBoundingClientRect();return r.top>=s.top-1&&r.bottom<=s.bottom+1}));
    await page.evaluate(()=>{Object.assign(visualViewport,{height:844,offsetTop:0});visualViewport.dispatchEvent(new Event('resize'));});
    await page.waitForFunction(()=>document.querySelector('.eut-assistance-viewport').dataset.keyboardOpen!=='true');
    assert.equal(await page.getByRole('textbox',{name:'Problema'}).inputValue(),'Rascunho preservado');
  }
  const close=page.getByRole('button',{name:'Fechar'});
  assert.equal(await page.locator('main').evaluate(el=>el.inert),true);
  const motion=await close.evaluate(el=>{const s=getComputedStyle(el);return {animation:s.animationName,transition:s.transitionDuration,scroll:s.scrollBehavior}});
  assert.deepEqual(motion,{animation:'none',transition:'0s',scroll:'auto'});
  await close.focus();
  await page.keyboard.press('Shift+Tab');
  assert(await page.getByRole('button',{name:'Continuar'}).evaluate(el=>document.activeElement===el));
  await page.keyboard.press('Tab');
  assert(await close.evaluate(el=>document.activeElement===el));
  await close.click();
  assert.equal(await page.locator('main').evaluate(el=>el.inert),false);
  assert(await page.getByRole('button',{name:'Abrir'}).evaluate(el=>document.activeElement===el));
  console.log('PASS viewport + inert + focus + reduced-motion',width);await context.close();
 }
 } finally {if(browser) await browser.close();if(server) await server.close();fs.rmSync(fixtureDir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exit(1)});
