import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.RUNNER_TEMP + "/eut-catalog-browser/node_modules/playwright");
const browser = await chromium.launch({ headless: true });
const base = "http://127.0.0.1:4181";
const captures = process.env.RUNNER_TEMP + "/eut-catalog-m3c-captures";
await mkdir(captures, { recursive: true });
try {
  for (const width of [320, 390, 768, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: "reduce", isMobile: width < 768, hasTouch: width < 768 });
    const blocked = [], errors = [];
    await context.route("**/*", route => {
      const req = route.request();
      if (new URL(req.url()).origin !== base || !["GET", "HEAD", "OPTIONS"].includes(req.method())) {
        blocked.push(req.method() + " " + new URL(req.url()).origin);
        return route.abort();
      }
      return route.continue();
    });
    const page = await context.newPage();
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(base);
    const search = page.getByRole("searchbox", { name: "Encontre uma especialidade ou serviço" });
    await search.waitFor();
    const status = page.getByRole("status");
    assert.match(await status.innerText(), /4 especialidades · 5 serviços específicos/);
    await page.screenshot({ path: captures + "/initial-" + width + ".png" });
    const dims = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: innerWidth, client: document.documentElement.clientWidth, offenders: [...document.querySelectorAll("main *")].filter(el => el.scrollWidth > el.clientWidth + 2).slice(0, 8).map(el => ({ tag: el.tagName, class: el.getAttribute("class"), scroll: el.scrollWidth, client: el.clientWidth })) }));
    assert.equal(dims.width, width, "Unexpected mobile layout viewport: " + JSON.stringify(dims));
    assert.ok(dims.scroll <= dims.width, "Horizontal overflow " + width + ": " + JSON.stringify(dims));
    await search.fill("manutencao notebook");
    assert.match(await status.innerText(), /1 especialidade · 1 serviço específico/);
    const result = page.getByRole("link", { name: "Manutenção de notebooks" });
    assert.equal(await result.count(), 1);
    const url = new URL(await result.getAttribute("href"), base);
    assert.equal(url.pathname, "/tecnicos");
    assert.equal(url.searchParams.get("especialidade"), "computadores");
    assert.equal(url.searchParams.get("servico"), "manutencao-notebook");
    assert.equal(await page.getByRole("link", { name: "Montagem de computadores" }).count(), 0);
    assert.ok((await result.boundingBox()).height >= 44, "service target under 44px");
    await page.screenshot({ path: captures + "/filtered-" + width + ".png" });
    const iconTile = page.getByRole("list", { name: "Especialidades do catálogo" }).locator("li").first();
    assert.equal(await iconTile.evaluate(el => getComputedStyle(el).transitionDuration), "0s");
    await search.fill("seleção inexistente ".repeat(4));
    assert.match(await status.innerText(), /0 especialidades/);
    assert.equal(await page.getByRole("link", { name: "Abrir busca geral de técnicos" }).getAttribute("href"), "/tecnicos");
    const clear = page.getByRole("button", { name: "Limpar filtro" });
    if (width < 768) await clear.tap(); else { await clear.focus(); await clear.press("Enter"); }
    assert.equal(await search.inputValue(), "");
    assert.equal(await search.evaluate(el => document.activeElement === el), true);
    assert.match(await status.innerText(), /4 especialidades · 5 serviços específicos/);
    await search.fill("eletrica");
    assert.match(await status.innerText(), /1 especialidade · 1 serviço específico/);
    assert.equal(await page.getByRole("link", { name: "Reparos elétricos" }).count(), 1);
    assert.deepEqual(errors, []);
    assert.deepEqual(blocked, []);
    console.log("PASS " + width + "px: catálogo, filtro, link canônico, alvo 44px, vazio, foco, layout e reduced-motion; sem requests externos/escritas.");
    await context.close();
  }
} finally {
  await browser.close();
}
