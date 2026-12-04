// Isolated QA only. All network and SQL access is pinned to loopback.
// Uses the candidate component and real, versioned RPCs from the disposable replay.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const api = new URL(process.env.API_URL ?? '');
const db = new URL(process.env.DB_URL ?? '');
for (const [url, port] of [[api, '54321'], [db, '54322']]) {
  assert(['127.0.0.1', 'localhost'].includes(url.hostname) && url.port === port, 'Nonlocal endpoint refused');
}
const anon = process.env.ANON_KEY;
const service = process.env.SERVICE_ROLE_KEY;
assert(anon && service && !process.env.SUPABASE_ACCESS_TOKEN, 'Ephemeral stack credentials required');
const password = 'EutQa619Only!2026';
const adminEmail = 'qa619-admin@example.invalid';
const reason = 'Homologação sintética isolada do lote 619';
const psql = sql => execFileSync('psql', [db.href, '-X', '-tA', '-v', 'ON_ERROR_STOP=1', '-c', sql], {
  encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
}).trim();

async function request(path, token = anon, body) {
  const url = new URL(path, api);
  assert.equal(url.origin, api.origin);
  const response = await fetch(url, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { apikey: token === service ? service : anon, authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(12000),
  });
  let data = null;
  try { data = await response.json(); } catch { /* no diagnostics from bodies */ }
  return { status: response.status, ok: response.ok, data };
}
const rpc = (name, token, body) => request('/rest/v1/rpc/' + name, token, body);
function ok(result, message) {
  assert(result.ok, message + ': HTTP ' + result.status);
  return result.data;
}
async function user(email, name, role) {
  const created = ok(await request('/auth/v1/admin/users', service, {
    email, password, email_confirm: true, user_metadata: { full_name: name },
  }), 'Create local synthetic identity');
  assert.match(created.id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  assert(['admin', 'cliente'].includes(role));
  psql("INSERT INTO public.user_roles(user_id,role) VALUES ('" + created.id + "', '" + role + "') ON CONFLICT DO NOTHING");
  assert.match(name,/^QA619-[A-Za-z ]+$/);
  psql("INSERT INTO public.profiles(id,full_name) VALUES ('" + created.id + "', '" + name + "') ON CONFLICT(id) DO UPDATE SET full_name=EXCLUDED.full_name");
  const session = ok(await request('/auth/v1/token?grant_type=password', anon, { email, password }), 'Local GoTrue login');
  const identity = ok(await request('/auth/v1/user', session.access_token), 'Verify local identity');
  assert.equal(identity.id, created.id);
  return { id: created.id, token: session.access_token };
}
const admin = await user(adminEmail, 'QA619-Admin', 'admin');
const a = await user('qa619-a@example.invalid', 'QA619-Cliente A', 'cliente');
const b = await user('qa619-b@example.invalid', 'QA619-Cliente B', 'cliente');
const args = id => ({ _search: id, _filter: 'todos', _page: 0 });
const action = (id, name) => ({
  _action: name, _user_id: id, _phone: null, _block_id: null,
  _message_id: null, _message_status: null, _reason: reason,
});
for (const token of [anon, a.token]) {
  assert(!(await rpc('eut_admin_accounts_snapshot', token, args(a.id))).ok, 'Unauthorized read accepted');
  assert(!(await rpc('eut_admin_contact_action', token, action(b.id, 'block_account'))).ok, 'Unauthorized write accepted');
}
assert(!(await rpc('eut_admin_contact_action', admin.token, action(admin.id, 'block_account'))).ok, 'Admin protection failed');
async function read(id, blocked) {
  const data = ok(await rpc('eut_admin_accounts_snapshot', admin.token, args(id)), 'Real snapshot');
  const matches = data.accounts.filter(row => row.id === id);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].blocked_account, blocked);
}
await read(a.id, false);
await read(b.id, false);

const root = resolve('.github/qa/eut-admin-619/.generated');
mkdirSync(root, { recursive: true });
writeFileSync(resolve(root, 'index.html'), '<!doctype html><html lang="pt-BR"><meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div><script type="module" src="/main.tsx"></script></html>');
writeFileSync(resolve(root, 'client.ts'), [
  'import {createClient} from "@supabase/supabase-js";',
  'const url = new URL(import.meta.env.VITE_QA_SUPABASE_URL);',
  'if (!["127.0.0.1","localhost"].includes(url.hostname) || url.port !== "54321") throw Error("Remote endpoint refused");',
  'export const supabase = createClient(url.href, import.meta.env.VITE_QA_ANON_KEY, {auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});',
].join('\n'));
writeFileSync(resolve(root, 'main.tsx'), [
  'import {useEffect,useState} from "react";',
  'import {createRoot} from "react-dom/client";',
  'import {supabase} from "@/integrations/supabase/client";',
  'import {AdminAccountsManager} from "@/components/admin-accounts-manager";',
  'import "@/styles.css";',
  'function App(){ const [ready,setReady]=useState(false); const [failed,setFailed]=useState(false);',
  'useEffect(()=>{void supabase.auth.signInWithPassword({email:import.meta.env.VITE_QA_EMAIL,password:import.meta.env.VITE_QA_PASSWORD}).then(async ({error})=>{',
  'if(error){setFailed(true);return;} const {data,error:verify}=await supabase.auth.getUser(); if(verify||!data.user){setFailed(true);return;} setReady(true);}).catch(()=>setFailed(true));},[]);',
  'return failed?<p role="alert">Local authentication failed</p>:ready?<main className="p-3"><AdminAccountsManager/></main>:<p>Autenticando localmente</p>;}',
  'createRoot(document.getElementById("root")!).render(<App/>);',
].join('\n'));
writeFileSync(resolve(root, 'vite.config.mjs'), [
  'import {defineConfig} from "vite"; import react from "@vitejs/plugin-react"; import tailwindcss from "@tailwindcss/vite";',
  'import path from "node:path"; import {fileURLToPath} from "node:url";',
  'const fixture = path.dirname(fileURLToPath(import.meta.url)); const repo = path.resolve(fixture,"../../../..");',
  'export default defineConfig({root:fixture,plugins:[react(),tailwindcss()],resolve:{alias:[{find:"@/integrations/supabase/client",replacement:path.resolve(fixture,"client.ts")},{find:"@",replacement:path.resolve(repo,"src")}],dedupe:["react","react-dom"]},server:{host:"127.0.0.1",port:4179,strictPort:true,fs:{allow:[repo]}}});',
].join('\n'));
const url = 'http://127.0.0.1:4179';
const server = spawn('./node_modules/.bin/vite', ['--config', resolve(root,'vite.config.mjs')], {
  env: { ...process.env, VITE_QA_SUPABASE_URL: api.origin, VITE_QA_ANON_KEY: anon, VITE_QA_EMAIL: adminEmail, VITE_QA_PASSWORD: password },
  stdio: ['ignore','ignore','ignore'],
});
let browser;
try {
  let ready = false;
  for (let i=0; i<60; i++) {
    if (server.exitCode !== null) throw Error('Vite fixture exited');
    try { if ((await fetch(url,{signal:AbortSignal.timeout(1000)})).ok) { ready = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve,500));
  }
  assert(ready, 'Local Vite not ready');
  browser = await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  for (const width of [390,768,1440]) {
    const page = await browser.newPage({viewport:{width,height:900},hasTouch:width<900});
    const errors = [];
    const outsiders = [];
    page.on('pageerror', () => errors.push('pageerror'));
    await page.route('**/*', route => {
      const endpoint = new URL(route.request().url());
      if (['127.0.0.1','localhost'].includes(endpoint.hostname) || ['data:','blob:'].includes(endpoint.protocol)) return route.continue();
      if (endpoint.hostname.endsWith('.supabase.co')) outsiders.push('hosted-supabase');
      return route.abort();
    });
    page.on('dialog', dialog => dialog.accept());
    await page.goto(url + '/?q=QA619-', {waitUntil:'domcontentloaded'});
    await page.getByText('QA619-Cliente A',{exact:true}).waitFor({timeout:30000});
    assert.equal(await page.getByRole('checkbox',{name:'Selecionar QA619-Admin'}).count(),0);
    for (const [label, desired] of [['Banir selecionadas',true],['Desbanir selecionadas',false]]) {
      await page.getByRole('checkbox',{name:/Selecionar contas desta página/}).check();
      await page.getByRole('button',{name:label,exact:true}).click();
      await page.getByRole('textbox',{name:/Motivo administrativo para auditoria do lote/}).fill(reason);
      await page.getByRole('button',{name:'Confirmar ações auditadas'}).click();
      const receipt = page.getByRole('region',{name:'Resultado individual do lote'});
      await receipt.getByRole('button',{name:'Fechar resultado'}).waitFor({timeout:20000});
      await receipt.getByText(/Selecionadas: 2 · Processadas: 2\/2 · Confirmadas: 2 · Sem confirmação: 0 · Não aplicáveis: 0/).waitFor();
      assert.equal(await receipt.getByText('Estado persistido confirmado por releitura.',{exact:true}).count(),2);
      await read(a.id,desired);
      await read(b.id,desired);
      assert.equal(ok(await rpc('eut_account_operational',a.token,{}),'Own operational state'),!desired);
      await receipt.getByRole('button',{name:'Fechar resultado'}).click();
      await page.getByRole('checkbox',{name:/Selecionar contas desta página/}).waitFor();
    }
    assert(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth+1),'Horizontal overflow at '+width);
    assert.equal(outsiders.length,0,'Hosted Supabase request attempted');
    assert.equal(errors.length,0,'Browser error');
    await page.close();
    console.log('PASS authenticated batch+readback at '+width+'px');
  }
  const aggregate = JSON.parse(psql("SELECT jsonb_build_object('total',count(*),'blocked',count(*) FILTER (WHERE action='block_account'),'unblocked',count(*) FILTER (WHERE action='unblock_account'),'targets',count(DISTINCT subject_user_id))::text FROM eut_moderation.contact_audit WHERE actor_id='"+admin.id+"' AND reason='"+reason+"'"));
  assert.deepEqual(aggregate,{total:12,blocked:6,unblocked:6,targets:2});
  await read(admin.id,false);
  console.log('PASS 12 audited writes, genuine GoTrue JWTs, admin protected, anon/nonadmin denied; no hosted writes');
} finally {
  await browser?.close();
  server.kill('SIGTERM');
  rmSync(root,{recursive:true,force:true});
}
