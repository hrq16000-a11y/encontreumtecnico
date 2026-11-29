/* Public, read-only Chromium smoke for the currently published Encontre um Técnico.
 * It does not authenticate, submit leads, acquire contacts or modify private data.
 * Mobile uses Chromium device emulation (NOT native Safari or a physical phone).
 */
const assert = require("node:assert/strict");
const { chromium, devices } = require("playwright");

const BASE = process.env.EUT_BASE_URL || "https://www.encontreumtecnico.com.br";
const route = (path) => new URL(path, BASE).toString();

async function visit(page, path) {
  const response = await page.goto(route(path), { waitUntil: "domcontentloaded", timeout: 60000 });
  assert(response, "No HTTP response for " + path);
  assert(response.status() >= 200 && response.status() < 400,
    path + " returned HTTP " + response.status());
  await page.locator("body").waitFor({ state: "visible", timeout: 20000 });
  // Diagnostic for SSR hydration races: wait for the client runtime to settle
  // before entering any user text. If this resolves losses, hydration is implicated.
  await page.waitForTimeout(1200);
}

async function eventuallyValue(field, expected, label) {
  // SSR may initially render an empty input before React rehydrates it.
  // Count an actual regression only if it remains wrong after hydration.
  for (let retry = 0; retry < 35; retry++) {
    if (await field.inputValue() === expected) return;
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  assert.equal(await field.inputValue(), expected, label);
}

async function expandAdvancedFilters(page) {
  // Bairro is intentionally inside a collapsed, but mounted, advanced region.
  const toggle = page.getByRole("button", { name: /Mais filtros/i });
  await toggle.waitFor({ state: "visible", timeout: 20000 });
  if (await toggle.getAttribute("aria-expanded") !== "true") await toggle.click();
  await page.locator("#filtro-bairro").waitFor({ state: "visible", timeout: 20000 });
}

async function preserveHome2(page, context) {
  await visit(page, "/home2");
  const field = page.locator('input[placeholder="Em qual cidade?"]');
  await field.waitFor({ state: "visible", timeout: 20000 });
  await field.fill("São José dos Pinhais");
  console.log("DIAG Home2 draft after input:", await page.evaluate(() =>
    sessionStorage.getItem("eut-ui-text-v1:home2")));
  const background = await context.newPage();
  await background.bringToFront();
  await page.waitForTimeout(850); // Exceeds existing filter debounce interval.
  await page.bringToFront();
  assert.equal(await field.inputValue(), "São José dos Pinhais", "Home2 loses city on tab switch");
  await background.close();
  await visit(page, "/como-funciona");
  await page.goBack({ waitUntil: "domcontentloaded" });
  await eventuallyValue(field, "São José dos Pinhais", "Home2 loses city on browser back");
  await page.reload({ waitUntil: "domcontentloaded" });
  await eventuallyValue(field, "São José dos Pinhais", "Home2 loses city on reload");
}

async function preserveGallery(page) {
  await visit(page, "/lp2/galeria");
  const query = page.locator('input[placeholder="Ex.: notebook, redes"]');
  const city = page.locator('input[placeholder="Município (ex.: Curitiba)"]');
  await query.waitFor({ state: "visible", timeout: 20000 });
  await query.fill("impressora e notebook");
  await city.fill("Pinhais");
  console.log("DIAG LP2 draft after input:", await page.evaluate(() =>
    sessionStorage.getItem("eut-ui-text-v1:lp2-gallery")));
  await visit(page, "/como-funciona");
  await page.goBack({ waitUntil: "domcontentloaded" });
  await eventuallyValue(query, "impressora e notebook", "LP2 loses incomplete specialty");
  await eventuallyValue(city, "Pinhais", "LP2 loses incomplete city");
  await page.reload({ waitUntil: "domcontentloaded" });
  await eventuallyValue(city, "Pinhais", "LP2 loses city after reload");
}

async function preserveSearch(page) {
  await visit(page, "/tecnicos");
  await expandAdvancedFilters(page);
  const field = page.locator("#filtro-bairro");
  await field.waitFor({ state: "visible", timeout: 30000 });
  await field.fill("Boqueirão");
  console.log("DIAG /tecnicos pending after input:", await page.evaluate(() =>
    sessionStorage.getItem("eut-filter-pending-v1:filtro-bairro")));
  await visit(page, "/como-funciona");
  await page.goBack({ waitUntil: "domcontentloaded" });
  await expandAdvancedFilters(page);
  await field.waitFor({ state: "visible", timeout: 20000 });
  await eventuallyValue(field, "Boqueirão", "Search loses pending neighborhood on history");
}

async function preserveAssistance(page) {
  await visit(page, "/contato");
  await page.getByRole("button", { name: /Pedir ajuda ao portal/i }).click();
  // The approved contact CTA already opens managed assistance at step 1.
  const problem = page.getByLabel("Qual problema está acontecendo?");
  await problem.waitFor({ state: "visible", timeout: 12000 });
  const service = page.getByLabel("Tipo de serviço");
  // This smoke also runs against the existing production release while a
  // new candidate is being reviewed. Exercise the enhanced field when present.
  if (await service.evaluate(element => element.tagName === "SELECT")) {
    await service.selectOption({ label: "Redes e Wi-Fi" });
  } else {
    const source = page.url();
    await service.fill("redes");
    await page.getByRole("option", { name: "Redes e Wi-Fi", exact: true }).waitFor();
    await service.press("ArrowDown");
    await service.press("Enter");
    assert.equal(await service.getAttribute("data-choice-value"), "Redes e Wi-Fi");
    assert.equal(page.url(), source, "Assistance selector navigated away");
  }
  await problem.fill("O notebook não conecta à rede Wi-Fi há dois dias");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Pedir ajuda ao portal/i }).click();
  const recovered = page.getByLabel("Qual problema está acontecendo?");
  await recovered.waitFor({ state: "visible", timeout: 12000 });
  assert.equal(await recovered.inputValue(), "O notebook não conecta à rede Wi-Fi há dois dias",
    "Assistance funnel loses incomplete description");
  // Intentionally never send the request or check consent: no production writes.
}

// H5: exact contract viewports, keyboard UX and voluntary IBGE correction.
async function pilar1AssistanceViewport(page, width) {
  await visit(page, "/contato");
  const trigger = page.getByRole("button", { name: "Pedir ajuda ao portal", exact: true });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Solicitar atendimento" });
  const close = dialog.getByRole("button", { name: "Fechar atendimento" });
  const problem = dialog.getByRole("textbox", { name: /Qual problema está acontecendo/ });
  await problem.waitFor({ state: "visible" });
  const geometry = await dialog.evaluate(el => {
    const r = el.getBoundingClientRect();
    return { viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth,
      height: innerHeight, left: r.left, right: r.right, top: r.top, bottom: r.bottom,
      reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
      scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior };
  });
  console.log("PILAR1_VIEWPORT", JSON.stringify({ width, ...geometry }));
  assert.equal(geometry.viewport, width, "Unexpected CSS viewport");
  assert(geometry.content <= width + 4, "Horizontal overflow");
  assert(geometry.left >= -1 && geometry.right <= width + 1 && geometry.top >= -1 &&
    geometry.bottom <= geometry.height + 1, "Dialog outside viewport");
  if (width === 390) assert(Math.abs(geometry.bottom - geometry.height) <= 2, "Mobile sheet not bottom-aligned");
  else assert(Math.abs((geometry.top + geometry.bottom) / 2 - geometry.height / 2) <= 4, "Desktop/modal not centered");
  assert(geometry.reducedMotion && geometry.scrollBehavior === "auto", "Reduced-motion preference not respected");
  assert.equal(await close.evaluate(el => document.activeElement === el), true, "Initial focus outside dialog");
  await close.press("Shift+Tab");
  assert(await dialog.evaluate(el => el.contains(document.activeElement)), "Reverse Tab escaped modal");
  const description = "O notebook não conecta à rede Wi-Fi há dois dias";
  await problem.fill(description);
  const service = dialog.getByRole("combobox", { name: "Tipo de serviço" });
  await service.fill("redes");
  await dialog.getByRole("option", { name: "Redes e Wi-Fi", exact: true }).waitFor();
  await service.press("ArrowDown");
  assert(await service.getAttribute("aria-activedescendant"), "Keyboard selection lacks active option");
  await service.press("Enter");
  assert.equal(await service.getAttribute("data-choice-value"), "Redes e Wi-Fi");
  await dialog.getByRole("button", { name: "Continuar", exact: true }).click();
  const toggle = dialog.getByRole("button", { name: /Corrigir região|Corrigir localização|Informar cidade|Ocultar edição/ });
  await toggle.click();
  assert.equal(await toggle.getAttribute("aria-expanded"), "true");
  assert(await toggle.evaluate(el => document.activeElement === el), "Location disclosure lost focus");
  const unified = dialog.getByRole("combobox", { name: "Localidade" });
  if (await unified.count()) {
    assert.equal(await dialog.getByRole("combobox", { name: "Estado (UF)" }).count(), 0);
    // Make an actual change even when approximate IP already selected Curitiba.
    if (await unified.getAttribute("data-choice-value") === "4106902" || await unified.inputValue() === "Curitiba/PR") {
      await unified.fill("Florianopolis");
      await dialog.getByText("Florianópolis/SC", {exact:true}).first().waitFor();
      await unified.waitFor({state:"hidden"});
      await toggle.click();
    }
    await unified.fill("Curitiba");
    await unified.waitFor({state:"hidden"});
    assert.equal(await toggle.getAttribute("aria-expanded"), "false");
    await page.waitForFunction(() => document.activeElement?.getAttribute("aria-expanded") === "false");
    assert(await toggle.evaluate(el => document.activeElement === el), "Auto-selection lost focus");
  } else {
  const state = dialog.getByRole("combobox", { name: "Estado (UF)" });
    await state.fill("Paraná");
    await dialog.getByRole("option", {name: "Paraná (PR)", exact: true}).click();
    const city = dialog.getByRole("combobox", { name: "Município" });
    await city.fill("Curitiba");
    await dialog.getByRole("option", { name: "Curitiba/PR", exact: true }).waitFor();
    await city.press("ArrowDown");
    await city.press("Enter");
    assert.equal(await city.getAttribute("data-choice-value"), "4106902", "Municipality not selected by IBGE ID");
    await toggle.click();
    assert.equal(await toggle.getAttribute("aria-expanded"), "false");
    assert(await toggle.evaluate(el => document.activeElement === el), "Collapsed location lost focus");
    }
  // The UF-specific IBGE catalogue may still be loading after the editor closes.
  await dialog.getByRole("status").filter({ hasText: /^Curitiba\/PR$/ }).waitFor({ state: "visible" });
  assert.equal(await dialog.getByRole("status").innerText(), "Curitiba/PR");
  assert.equal(await dialog.getByRole("checkbox").isChecked(), false, "Consent must not be preselected");
  assert(await dialog.getByRole("button", { name: /Solicitar gestão/ }).isDisabled(), "Submit without consent/contact enabled");
  await toggle.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert(await trigger.evaluate(el => document.activeElement === el), "Closing did not return focus");
  await trigger.click();
  await dialog.getByText("Curitiba/PR", {exact: true}).waitFor();
  // The UF-specific IBGE catalogue may still be loading after the editor closes.
  await dialog.getByRole("status").filter({ hasText: /^Curitiba\/PR$/ }).waitFor({ state: "visible" });
  assert.equal(await dialog.getByRole("status").innerText(), "Curitiba/PR");
  await dialog.getByRole("button", { name: "Voltar ao problema" }).click();
  assert.equal(await problem.inputValue(), description, "Draft description lost");
  assert.equal(await service.getAttribute("data-choice-value"), "Redes e Wi-Fi", "Draft service lost");
  assert.equal(page.url(), route("/contato"), "Contextual flow navigated away");
  await close.click();
  // No contact, consent or submit; the synthetic draft stays in a disposable context.
}

async function anonymousPrivatePanels(page) {
  // Real Chromium against production, without an auth token. Read only.
  // Never click buttons that could create, approve, block, pay or edit anything.
  const checks = [
    { path: "/area-cliente", marker: "Entre com uma conta de cliente", forbidden: "Registrar minha necessidade" },
    { path: "/area-tecnico", marker: "Entre para acessar seu painel", forbidden: "Cadastro guiado" },
    { path: "/admin/tecnicos", marker: "Entre com uma conta de administrador", forbidden: "Gestão administrativa de técnicos" },
  ];
  for (const check of checks) {
    await visit(page, check.path);
    await page.waitForFunction((text) => document.body.innerText.includes(text), check.marker, { timeout: 20000 });
    const body = await page.locator("body").innerText();
    assert(!body.includes(check.forbidden), check.path + " shows authenticated editor to a visitor");
    assert((await page.locator('input[type="password"]').count()) === 0,
      check.path + " unexpectedly requests password in a private panel");
  }
}


async function publicMobileNeighborhoods(page) {
  // Real Chromium rendering with a mobile context, but not a physical Android
  // or iPhone. Only public URLs; never authenticate or submit a form.
  for (const width of [320, 375, 390, 768]) {
    await page.setViewportSize({ width, height: 812 });
    for (const path of ["/", "/tecnicos", "/lp2/galeria"]) {
      await visit(page, path);
      const size = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        content: document.documentElement.scrollWidth,
      }));
      console.log("MOBILE_WIDTH", JSON.stringify({ width, path, ...size }));
      assert(size.content <= size.viewport + 4,
        path + " has horizontal overflow at " + width + "px: " +
        size.content + " > " + size.viewport);
    }
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await visit(page, "/tecnicos");
  const locationToggle = page.getByRole("button", { name: /Alterar localização|Fechar localização/i });
  await locationToggle.waitFor({ state: "visible" });
  if (await locationToggle.getAttribute("aria-expanded") !== "true") await locationToggle.click();
  await expandAdvancedFilters(page);
  const neighborhood = page.locator("#filtro-bairro");
  const unified = page.getByRole("combobox", { name: "Localidade" });
  if (await unified.count()) {
    assert.equal(await page.getByRole("combobox", {name:"Estado (UF)"}).count(),0);
    for (const [field,name] of [[unified,"Localidade"],[neighborhood,"Bairro"]]) {
      const box = await field.boundingBox();
      assert(box && box.width >= 44 && box.height >= 44, name + " is not touchable");
    }
    if (await unified.getAttribute("data-choice-value") === "4125506") {
      await unified.fill("Curitiba");
      await unified.waitFor({state:"hidden"});
      await locationToggle.click();
    }
    await unified.fill("Sao Jose dos Pinhais");
    await page.waitForFunction(() => new URL(location.href).searchParams.get("cidade") === "São José dos Pinhais");
    await unified.waitFor({state:"hidden"});
    assert.equal(new URL(page.url()).searchParams.get("uf"),"PR");
  } else {
  const state = page.getByRole("combobox", { name: "Estado (UF)" });
    const city = page.locator("#filtro-cidade");
    await state.waitFor({ state: "visible" });
    await city.waitFor({ state: "visible" });
    for (const [field, name] of [
      [state, "UF"], [city, "Município"], [neighborhood, "Bairro"],
    ]) {
      const box = await field.boundingBox();
      assert(box && box.width >= 44, name + " is not touchable/visible");
      console.log("MOBILE_TOUCH_TARGET", JSON.stringify({
        name, width: box.width, height: box.height,
        // A pre-release smoke against production measures touch height.
        // The PR's source gate verifies the 44px correction before deploy.
        needsHeightFix: box.height < 44,
      }));
    }
    // Confirm a real UF choice instead of assuming a native select is still rendered.
    async function chooseState(label, uf) {
      await state.fill(label);
      await page.locator('#filtro-uf-choices [data-option-value="' + uf + '"]').click();
      await page.waitForFunction(expected =>
        document.querySelector("#filtro-uf")?.getAttribute("data-choice-value") === expected, uf);
    }
    // A regional hint may already have selected PR. Make the actual transition explicit.
    if (await state.getAttribute("data-choice-value") === "PR") await chooseState("Santa Catarina", "SC");
    const previousCity = await city.elementHandle();
    await chooseState("Paraná", "PR");
    await page.waitForFunction(previous => !previous.isConnected, previousCity);
    await previousCity.dispose();
    // Wait for the official catalogue rather than silently exercising the manual fallback.
    const officialCity = page.getByRole("combobox", { name: "Cidade" });
    await officialCity.waitFor({ state: "visible" });
    await officialCity.fill("São José dos Pinhais");
    await page.locator("#filtro-cidade-choices").getByRole("option", { name: "São José dos Pinhais/PR", exact: true }).click();
    await page.waitForFunction(() => new URL(location.href).searchParams.get("cidade") === "São José dos Pinhais");
    }
  await expandAdvancedFilters(page);
  const suggestions = page.locator("#eut-bairro-diretorio");
  await suggestions.waitFor({ state: "attached", timeout: 20000 });
  const labels = await suggestions.locator("option").evaluateAll(options => options.map(option => option.value));
  assert(labels.includes("Itália"), "Official SJP neighborhood suggestions missing");
  assert(!labels.includes("Jardim Itália"),
    "The public catalog should not invent the owner's neighborhood label");
  await neighborhood.fill("Jardim Itália");
  await page.waitForTimeout(700);
  assert.equal(await neighborhood.inputValue(), "Jardim Itália",
    "Free-form neighborhood overwritten after client search debounce");
  console.log("PASS mobile public filters: IBGE municipality, manual bairro and no overflow");
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const failures = [];
  try {
    const desktop = await browser.newContext({ locale: "pt-BR", viewport: { width: 1365, height: 900 } });
    for (const [name, action] of [
      ["desktop: Home2 tabs/back/reload", preserveHome2],
      ["desktop: LP2 gallery/back/reload", preserveGallery],
      ["desktop: /tecnicos pending search", preserveSearch],
      ["desktop: assistance draft/reload", preserveAssistance],
      ["desktop: anonymous private panel boundaries", anonymousPrivatePanels],
    ]) {
      const page = await desktop.newPage();
      page.setDefaultTimeout(20000);
      try { await action(page, desktop); console.log("PASS " + name); }
      catch (error) { failures.push(name + ": " + error.message); console.error("FAIL " + name + ": " + error.message); }
      finally { await page.close(); }
    }
    await desktop.close();
    const mobile = await browser.newContext({ ...devices["iPhone 13"], locale: "pt-BR" });
    const page = await mobile.newPage();
    page.setDefaultTimeout(20000);
    try { await preserveHome2(page, mobile); console.log("PASS mobile Chromium emulation: Home2 tabs/back/reload"); }
    catch (error) { failures.push("mobile Chromium Home2: " + error.message); console.error("FAIL mobile Home2: " + error.message); }
    try { await publicMobileNeighborhoods(page); console.log("PASS mobile Chromium: neighborhood, widths and filters"); }
    catch (error) { failures.push("mobile Chromium public geography: " + error.message); console.error("FAIL mobile geography: " + error.message); }
    finally { await mobile.close(); }
    for (const width of [390, 768, 1440]) {
      const context = await browser.newContext({ locale: "pt-BR", viewport: {width, height: 900},
        reducedMotion: "reduce", ...(width === 390 ? {isMobile: true, hasTouch: true} : {}) });
      const page = await context.newPage();
      page.setDefaultTimeout(20000);
      try { await pilar1AssistanceViewport(page, width); console.log("PASS H5 assistance " + width + "px"); }
      catch (error) { failures.push("H5 assistance " + width + "px: " + error.message); console.error("FAIL H5 " + width + "px: " + error.message); }
      finally { await context.close(); }
    }
  } finally { await browser.close(); }
  if (failures.length) {
    console.error("\nBrowser checks not homologated:\n" + failures.map(f => " - " + f).join("\n"));
    process.exitCode = 1;
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
