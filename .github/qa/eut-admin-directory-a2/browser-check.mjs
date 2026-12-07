// No hosted credentials, data, endpoint, service key in browser, or intercepted RPC response.
// All mutations below target synthetic identities in the actual disposable replayed database.
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(process.env.RUNNER_TEMP + "/eut-directory-browser/package.json");
const { chromium } = require("playwright");
const api = process.env.API_URL;
const anon = process.env.ANON_KEY;
const service = process.env.SERVICE_ROLE_KEY;
const base = "http://127.0.0.1:4179";
const sensitive = new Set();
let phase = "local guard";
function check(value, context) { if (!value) throw Error(context); }
check(api === "http://127.0.0.1:54321" && !!anon && !!service, "Local API required");
const pg = new URL(process.env.DB_URL || "http://invalid.invalid");
check(pg.hostname === "127.0.0.1" && pg.port === "54322" && pg.pathname === "/postgres", "Local database required");
function sql(query, vars = {}) {
  try {
    return execFileSync("psql", [process.env.DB_URL, "-X", "-Aqt", "-v", "ON_ERROR_STOP=1",
      ...Object.entries(vars).flatMap(([k,v])=>["-v",k+"="+v])],
      { input:query, encoding:"utf8", stdio:["pipe","pipe","pipe"] }).trim();
  } catch { throw Error("Local SQL assertion failed"); }
}
async function http(path, {token, key=anon, body, method="POST"} = {}) {
  check(path.startsWith("/auth/v1/") || path.startsWith("/rest/v1/"),"Expected local API path");
  const response=await fetch(api+path,{method,headers:{apikey:key,authorization:"Bearer "+(token||key),"content-type":"application/json"},
    ...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(20000)});
  let data=null; try { data=await response.json(); } catch {}
  return {status:response.status,data};
}
function success(r, context) { check(r.status>=200&&r.status<300,context+" HTTP "+r.status); return r.data; }
function denied(r, context) { check(r.status===401||r.status===403||r.status===404,context+" not denied"); }
function rpc(token,name,body) { return http("/rest/v1/rpc/"+name,{token,body}); }
async function get(token,name,body) { return success(await rpc(token,name,body),name); }
function remember(v) { if(typeof v==="string"&&v.length>=12)sensitive.add(v); }
function session(s,u) {
  check(!!s?.access_token&&!!s?.refresh_token,"Issued session absent");
  remember(s.access_token);remember(s.refresh_token);
  const claims=JSON.parse(Buffer.from(s.access_token.split(".")[1],"base64url").toString("utf8"));
  check(claims.sub===u.id&&claims.role==="authenticated"&&/^[0-9a-f-]{36}$/.test(claims.session_id||""),"Unexpected real JWT claims");
  check(sql("SELECT count(*) FROM auth.sessions WHERE id=:'session'::uuid AND user_id=:'id'::uuid;",{session:claims.session_id,id:u.id})==="1","Session absent in real Auth DB");
  return {token:s.access_token,id:claims.session_id};
}
async function seed(role,name) {
  const email="qa-directory-"+randomUUID()+"@example.invalid";
  const password="QaLocal_"+randomUUID()+"!";
  remember(password);
  const u=success(await http("/auth/v1/admin/users",{key:service,token:service,body:{
    email,password,email_confirm:true,user_metadata:{full_name:name}
  }}),"Seed synthetic GoTrue identity");
  check(/^[0-9a-f-]{36}$/.test(u?.id||""),"Synthetic UUID missing");
  sql("INSERT INTO public.user_roles(user_id,role) VALUES (:'id'::uuid,:'role'::public.app_role) ON CONFLICT DO NOTHING; INSERT INTO public.profiles(id,full_name) VALUES (:'id'::uuid,:'name') ON CONFLICT(id) DO UPDATE SET full_name=EXCLUDED.full_name;",
    {id:u.id,role,name});
  return {id:u.id,email,password,name};
}
async function login(u) {
  const s=success(await http("/auth/v1/token?grant_type=password",{body:{email:u.email,password:u.password}}),"Real GoTrue login");
  return session(s,u);
}
const snapshotArgs=id=>({_search:id,_filter:"todos",_page:0});
const directoryArgs=(_search="QA Directory")=>({_search,_state:"ativo",_role:"cliente",_limit:20,_after_name:null,_after_key:null});
const nameArgs=(id,name,reason)=>({_user_id:id,_full_name:name,_reason:reason});
async function exact(token,id) {
  const s=await get(token,"eut_admin_accounts_snapshot",snapshotArgs(id));
  check(s.accounts?.length===1&&s.accounts[0].id===id,"Exact readback failed");
  return s.accounts[0];
}
function verifyAudit(actor,target,action,reason,expected) {
  check(sql("SELECT count(*) FROM public.eut_admin_management_log WHERE actor_id=:'actor'::uuid AND target_key=:'target' AND action=:'action' AND reason=:'reason';",
    {actor:actor.id,target:target.id,action,reason})===String(expected),"Audit cardinality differs");
}
function roleCount(u,role) {
  return sql("SELECT count(*) FROM public.user_roles WHERE user_id=:'id'::uuid AND role=:'role'::public.app_role;",{id:u.id,role});
}
async function browserLogin(page,u) {
  await page.goto(base);
  await page.getByLabel("E-mail QA").fill(u.email);
  await page.getByLabel("Senha QA").fill(u.password);
  const issued=page.waitForResponse(r=>r.url().startsWith(api+"/auth/v1/token?")&&r.request().method()==="POST");
  await page.getByRole("button",{name:"Entrar QA",exact:true}).click();
  const response=await issued;
  check(response.ok(),"Browser Auth failed");
  return session(await response.json(),u);
}
async function safeContext(browser,width) {
  const ctx=await browser.newContext({viewport:{width,height:900},locale:"pt-BR",reducedMotion:"reduce"});
  const page=await ctx.newPage(), external=[], errors=[];
  page.on("pageerror",()=>errors.push("pageerror"));
  await page.route("**/*",route=>{
    const origin=new URL(route.request().url()).origin;
    if(![base,api].includes(origin)){external.push(origin);return route.abort();}
    return route.continue();
  });
  return {ctx,page,external,errors};
}
async function noOverflow(page) {
  const hasOverflow=await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+4);
  check(!hasOverflow,"Horizontal viewport overflow");
}
async function waitText(locator) { await locator.waitFor({state:"visible"}); }
async function run() {
  phase="seed";
  const admin=await seed("admin","QA Administrator");
  const directory=[];
  for(let i=0;i<20;i++)directory.push(await seed("cliente","QA Directory Person "+String(i).padStart(2,"0")));
  const target=await seed("cliente","QA Directory Zulu");
  const adminSession=await login(admin), nonAdmin=await login(directory[0]);
  phase="negative permissions";
  for(const token of [undefined,nonAdmin.token]) {
    denied(await rpc(token,"eut_admin_users_unified_360",directoryArgs()),"Directory");
    denied(await rpc(token,"eut_admin_accounts_snapshot",snapshotArgs(target.id)),"Snapshot");
    denied(await rpc(token,"eut_admin_account_edit_name",nameArgs(target.id,"QA Directory Forbidden","Negative local QA")),"Name");
  }
  const protectedName=await rpc(adminSession.token,"eut_admin_account_edit_name",nameArgs(admin.id,"QA Forbidden","Protect sole admin QA"));
  check(protectedName.status>=400&&protectedName.status<500,"Sole admin rename must be denied");
  verifyAudit(admin,target,"account_display_name","Negative local QA",0);
  check((await exact(adminSession.token,target.id)).full_name===target.name,"Unauthorized rename changed fixture");

  const browser=await chromium.launch({headless:true});
  try {
    for(const width of [390,768,1440]) {
      phase="browser client "+width;
      const c=await safeContext(browser,width);
      try {
        await browserLogin(c.page,directory[0]);
        await waitText(c.page.getByText("Papel não autorizado QA",{exact:true}));
        check(await c.page.getByRole("heading",{name:"Usuários",exact:true}).count()===0,"Client saw administration");
        check(c.external.length===0&&c.errors.length===0,"Client browser network/error guard");
      } finally { await c.ctx.close(); }
      const q=await safeContext(browser,width);
      try {
        const p=q.page;
        phase="browser admin login "+width;
        const browserSession=await browserLogin(p,admin);
        await waitText(p.getByText("Administrador autenticado QA",{exact:true}));
        phase="cursor pagination "+width;
        await p.getByRole("tab",{name:"Clientes",exact:true}).click();
        await p.getByRole("textbox",{name:/Buscar usuário/}).fill("QA Directory");
        await p.getByRole("button",{name:"Buscar",exact:true}).click();
        await p.getByRole("combobox",{name:"Situação"}).selectOption("ativo");
        await p.getByRole("combobox",{name:"Por página"}).selectOption("20");
        await waitText(p.getByText(/21 usuário\(s\) · página 1 de 2 · 20 exibido/));
        await p.getByRole("button",{name:"Próxima",exact:true}).click();
        await waitText(p.getByRole("heading",{name:target.name,exact:true}));
        await p.getByRole("button",{name:"Atualizar lista",exact:true}).click();
        await waitText(p.getByText(/21 usuário\(s\) · página 1 de 2/));
        await p.getByRole("button",{name:"Próxima",exact:true}).click();
        await p.getByRole("button",{name:"Gerenciar conta",exact:true}).click();
        const dialog=p.getByRole("dialog");
        await dialog.getByRole("button",{name:"Editar nome",exact:true}).click();
        const renamed="QA Directory Aardvark", nameReason="QA real rename "+width;
        await dialog.getByLabel("Nome completo").fill(renamed);
        await dialog.getByLabel("Motivo administrativo obrigatório").fill(nameReason);
        p.once("dialog",d=>d.accept());
        await dialog.getByRole("button",{name:"Confirmar e registrar",exact:true}).click();
        await waitText(dialog.getByText(/operação confirmada e auditada/));
        await p.keyboard.press("Escape");
        await dialog.waitFor({state:"hidden"});
        await waitText(p.getByRole("heading",{name:renamed,exact:true}));
        check(await p.getByRole("textbox",{name:/Buscar usuário/}).inputValue()==="QA Directory","Search lost");
        check(await p.getByRole("combobox",{name:"Situação"}).inputValue()==="ativo","Status lost");
        check(await p.getByRole("combobox",{name:"Por página"}).inputValue()==="20","Page-size lost");
        check(await p.getByRole("button",{name:"Primeira",exact:true}).isDisabled(),"Stale page boundary");
        check((await exact(adminSession.token,target.id)).full_name===renamed,"Independent readback failed");
        const first=await get(adminSession.token,"eut_admin_users_unified_360",directoryArgs());
        check(first.total===21&&first.items.some(i=>i.user_key==="account:"+target.id&&i.name===renamed),"Rename not found in real first page");
        verifyAudit(admin,target,"account_display_name",nameReason,1);
        await noOverflow(p);

        phase="logout "+width;
        await p.getByRole("button",{name:"Sair QA",exact:true}).click();
        await waitText(p.getByRole("button",{name:"Entrar QA",exact:true}));
        check(sql("SELECT count(*) FROM auth.sessions WHERE id=:'id'::uuid;",{id:browserSession.id})==="0","Session not revoked by logout");
        check(q.external.length===0&&q.errors.length===0,"Browser external requests or JS errors");
        console.log("ADMIN_DIRECTORY_PASS width="+width+" real_auth=true cursor_reset=true persisted_rename=true audit_exact=true logout=true external=0 overflow=0");
        const restored=await get(adminSession.token,"eut_admin_account_edit_name",nameArgs(target.id,target.name,"QA reset fixture "+width));
        check(restored.ok===true&&(await exact(adminSession.token,target.id)).full_name===target.name,"Fixture reset failed");
      } finally { await q.ctx.close(); }
    }
  } finally { await browser.close(); }
  phase="log privacy";
  const names=execFileSync("docker",["ps","--format","{{.Names}}"],{encoding:"utf8"}).trim().split("\n").filter(n=>n.endsWith("_eut-admin-directory-a2-qa"));
  check(["db","auth","rest","kong"].every(k=>names.some(n=>n.startsWith("supabase_"+k+"_"))),"Missing disposable log source");
  for(const name of names) {
    const r=spawnSync("docker",["logs",name],{encoding:"utf8",maxBuffer:64*1024*1024,stdio:["ignore","pipe","pipe"]});
    check(r.status===0&&!r.error,"Cannot verify disposable logs");
    const log=(r.stdout||"")+(r.stderr||"");
    check(![...sensitive].some(s=>log.includes(s)),"Synthetic credentials appeared in logs");
  }
  check(roleCount(admin,"admin")==="1","Sole admin not preserved");
  console.log("ADMIN_DIRECTORY_PASS real_permissions=true audit=true log_privacy=true");
}
run().catch(()=>{ console.error("ADMIN_DIRECTORY_FAIL phase="+phase+" (details withheld to protect credentials)"); process.exitCode=1; });
