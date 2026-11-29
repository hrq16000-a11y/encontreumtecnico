import { createRequire } from 'node:module';
import { check, user, login, get, remember, captureLogCheck, verifySecretFreeLog } from './local.mjs';
const base='http://127.0.0.1:4179';
const require=createRequire(process.env.RUNNER_TEMP+'/eut-a18-browser/package.json');
const { chromium }=require('playwright');
const admin=await user('admin','browser-admin');
const a=await login(admin);
const browser=await chromium.launch({headless:true});
const widths=[390,768,1440];
const allowed=new Set([base,'http://127.0.0.1:54321']);
let outside=0,errors=0;
async function open(width,u,role){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  await context.route('**/*',route=>{
    const origin=new URL(route.request().url()).origin;
    if(!allowed.has(origin)){outside++;return route.abort();}
    return route.continue();
  });
  const page=await context.newPage();
  page.on('pageerror',()=>{errors++;});
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.getByLabel('E-mail QA',{exact:true}).fill(u.email);
  await page.getByLabel('Senha QA',{exact:true}).fill(u.password);
  await page.getByRole('button',{name:'Entrar QA'}).click();
  await page.getByText(role+' autenticado QA',{exact:true}).waitFor();
  return {context,page};
}
async function geometry(page,dialog=false){
  const fits=await page.evaluate((d)=>{
    const root=document.documentElement;
    if(root.scrollWidth>innerWidth+2)return false;
    if(!d)return true;
    const node=document.querySelector('[role="dialog"]');
    if(!node)return false;
    const r=node.getBoundingClientRect();
    return r.x>=-2 && r.right<=innerWidth+2 && r.y>=-2 && r.bottom<=innerHeight+2 && node.scrollWidth<=node.clientWidth+2;
  },dialog);
  check(fits,'Horizontal overflow or off-screen dialog in viewport');
}
async function ensureNoSecret(page,secret){
  const leaked=await page.evaluate(s=>location.href.includes(s) || [localStorage,sessionStorage].some(store=>
    Object.keys(store).some(key=>key.includes(s)||String(store.getItem(key)).includes(s))),secret);
  check(!leaked,'Proof secret in URL or browser storage');
}
async function captureBrowserSession(page){
  const tokens=await page.evaluate(()=>Object.keys(localStorage).flatMap(k=>{
    try { const v=JSON.parse(localStorage.getItem(k)); return [v?.access_token,v?.refresh_token].filter(Boolean); }catch{return [];}
  }));
  tokens.forEach(remember);
}
let stage='initialization';
try{
  for(const width of widths){
    stage=width+': login';
    const holder=await user('cliente','browser-'+width);
    const ui=await open(width,admin,'Administrador');
    const customer=await open(width,holder,'Cliente');
    const p=ui.page,c=customer.page;
    await captureBrowserSession(p); await captureBrowserSession(c);
    stage=width+': create and edit';
    await p.getByRole('button',{name:'Abrir cadastro QA'}).click();
    const dialog=p.getByRole('dialog');
    await dialog.getByLabel('Nome do cliente',{exact:true}).fill('Ficha navegador '+width);
    const uf=dialog.getByRole('combobox',{name:'UF para pesquisar município'});
    await uf.fill('Parana'); await uf.press('Enter');
    const city=dialog.getByRole('combobox',{name:'Pesquisar município IBGE'});
    await city.fill('Curitiba'); await city.press('Enter');
    await dialog.getByText(/Curitiba\/PR · IBGE 4106902/).waitFor();
    await dialog.getByLabel('Justificativa administrativa').fill('Homologação por navegador');
    await dialog.getByRole('button',{name:'Cadastrar cliente'}).click();
    await dialog.getByText('Operação salva e confirmada pela releitura da ficha.',{exact:true}).waitFor();
    const idText=await dialog.getByText(/^UUID:/).textContent();
    const id=idText?.match(/[a-f0-9-]{36}/)?.[0];
    check(!!id,'Created record UUID absent');
    await geometry(p,true);
    await dialog.getByLabel('Nome do cliente',{exact:true}).fill('Ficha revisada navegador '+width);
    await dialog.getByLabel('Justificativa administrativa').fill('Revisão por navegador');
    await dialog.getByRole('button',{name:'Salvar edição'}).click();
    await dialog.getByText(/Revisão 2$/).waitFor();
    const before=await get(a.token,'eut_admin_client_record_get',{_record_id:id});
    check(before.name==='Ficha revisada navegador '+width && before.city_ibge_id===4106902 && before.revision===2,'UI create/edit did not persist');
    stage=width+': issue';
    await dialog.getByRole('button',{name:'Vincular conta existente'}).click();
    const panel=dialog.getByRole('region',{name:'Vínculo por prova de titularidade'});
    await panel.getByLabel('UUID exato da conta').fill(holder.id);
    await panel.getByRole('button',{name:'Consultar prova'}).click();
    await panel.getByText(/Prova não localizada nesta consulta/).waitFor();
    await panel.getByLabel('Como verificou o titular?').selectOption('verified_in_person');
    const issueBtn=panel.getByRole('button',{name:'Emitir prova temporária'});
    check(await issueBtn.isDisabled(),'Issue without attestation possible');
    await panel.getByLabel(/Verifiquei de forma independente/).check();
    await issueBtn.click();
    const code=panel.getByLabel('Código de uso único',{exact:true});
    await code.waitFor();
    check(await code.getAttribute('type')==='password','Proof not masked');
    const secret=await code.inputValue(),proofText=await panel.getByText(/^Prova:/).textContent();
    const proof=proofText?.match(/[a-f0-9-]{36}/)?.[0];
    check(/^[a-f0-9]{64}$/.test(secret)&&!!proof,'Proof receipt not displayed');
    remember(secret); await ensureNoSecret(p,secret);
    await geometry(p,true);
    // A pending proof panel cannot be accidentally dismissed by Escape.
    await p.keyboard.press('Escape');check(await panel.isVisible(),'Proof panel dismissed unexpectedly');
    stage=width+': holder consent';
    await c.getByRole('button',{name:'Recebi um código de vínculo de cadastro'}).click();
    await c.getByLabel('Referência da prova').fill(proof);
    await c.getByLabel('Código de uso único',{exact:true}).fill(secret);
    const acceptBtn=c.getByRole('button',{name:'Confirmar titularidade'});
    check(await acceptBtn.isDisabled(),'Consent was optional');
    await c.getByLabel(/Confirmo que solicitei/).check();
    await acceptBtn.click();
    await c.getByText(/O vínculo ainda depende da revisão do administrador/).waitFor();
    check(await c.getByLabel('Código de uso único',{exact:true}).count()===0,'Code retained after accept');
    await ensureNoSecret(c,secret); await geometry(c);
    stage=width+': finalization and reopen';
    await panel.getByRole('button',{name:'Consultar prova'}).click();
    await panel.getByText('Aceita pelo titular',{exact:true}).waitFor();
    check(await panel.getByLabel('Código de uso único',{exact:true}).count()===0,'Readback redisplayed code');
    await panel.getByLabel(/Confirmo que revisei esta prova/).check();
    await panel.getByRole('button',{name:'Confirmar vínculo'}).click();
    await dialog.getByText('Vínculo salvo e confirmado pela releitura da ficha e da prova.',{exact:true}).waitFor();
    await dialog.getByText('Conta vinculada: '+holder.id+'. O estado da conta é independente da ficha.',{exact:true}).waitFor();
    await geometry(p,true); await ensureNoSecret(p,secret);
    await dialog.getByRole('button',{name:'Fechar',exact:true}).click();
    await p.getByLabel('UUID ficha QA').fill(id);
    await p.getByRole('button',{name:'Reabrir ficha QA'}).click();
    await p.getByRole('dialog').getByText('Conta vinculada: '+holder.id+'. O estado da conta é independente da ficha.',{exact:true}).waitFor();
    const list=await get(a.token,'eut_admin_users_unified_360',{_search:id,_role:'cliente',_state:'todos',_limit:50,_after_name:null,_after_key:null});
    check(list.total===1 && list.items[0]?.linked_client?.record_id===id,'Directory identity not unique after browser link');
    verifySecretFreeLog(secret);
    await ui.context.close();await customer.context.close();
    console.log('PASS: actual CRUD/proof components, real signed sessions, keyboard city selection, masked consent, persisted link/reopen, no overflow at '+width+'px');
  }
  check(outside===0 && errors===0,'Unexpected external network or page error');
  captureLogCheck();
} catch {
  // Playwright error messages may include locator values; never print them or attach traces/screenshots containing codes.
  throw Error('Browser QA failed at stage '+stage+' (details suppressed to avoid secrets)');
} finally {await browser.close();}
