// No hosted credentials, data, endpoint, service key in browser, or intercepted RPC response.
// All mutations below target synthetic identities in the actual disposable replayed database.
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(process.env.RUNNER_TEMP + "/eut-technician-bulk-browser/package.json");
const { chromium } = require("playwright");
const api = process.env.API_URL;
const anon = process.env.ANON_KEY;
const service = process.env.SERVICE_ROLE_KEY;
const base = "http://127.0.0.1:4179";
const sensitive = new Set();
let phase = "local guard";
class QAFailure extends Error {}
function check(value, context) { if (!value) throw new QAFailure(context); }
check(api === "http://127.0.0.1:54321" && !!anon && !!service, "Local API required");
const pg = new URL(process.env.DB_URL || "http://invalid.invalid");
check(pg.hostname === "127.0.0.1" && pg.port === "54322" && pg.pathname === "/postgres", "Local database required");
function sql(query, vars = {}) {
  try {
    return execFileSync("psql", [process.env.DB_URL, "-X", "-Aqt", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose",
      ...Object.entries(vars).flatMap(([k,v])=>["-v",k+"="+v])],
      { input:query, encoding:"utf8", stdio:["pipe","pipe","pipe"] }).trim();
  } catch (error) {
    const code=String(error?.stderr??"").match(/ERROR:\s+([A-Z0-9]{5}):/)?.[1]??"unknown";
    throw new QAFailure("Local SQL error state="+code);
  }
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
  const email="qa-tech-bulk-"+randomUUID()+"@example.invalid";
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

const registryArgs = name => ({_search:name,_limit:100,_offset:0});
const saveArgs = (origin,source,name,reason) => ({
  _origin:origin,_source_id:source,_expected_updated_at:null,_reason:reason,
  _payload:{display_name:name,city_ibge_id:null,ddd:null,region_approx:null,
    category_slugs:[],service_slugs:[],admin_active:true,is_demo:false,phone_action:"keep"}
});
const archiveArgs = (record,action,reason) => ({
  _technician_id:record.technician_id,_expected_updated_at:record.updated_at,_action:action,_reason:reason
});
const portalArgs = (id,action,reason) => ({p_id:id,p_action:action,p_value:{},p_reason:reason});
const legacyArgs = (id,action,reason) => ({p_ids:[id],p_action:action,p_value:"",p_reason:reason});
async function registryExact(token,name,id) {
  const rows=await get(token,"eut_admin_technician_registry_list",registryArgs(name));
  check(Array.isArray(rows),"Registry readback unavailable");
  const matches=rows.filter(row=>row.technician_id===id);
  check(matches.length===1,"Registry exact ID absent");
  return matches[0];
}
function verifyAudit(actor,target,reason,expected) {
  check(sql("SELECT count(*) FROM public.eut_admin_management_log WHERE actor_id=:'actor'::uuid AND target_key=:'target' AND reason=:'reason';",
    {actor:actor.id,target,reason})===String(expected),"Audit cardinality differs");
}
function verifyCorrelation(actor,reference,expected) {
  check(sql("SELECT count(*) FROM public.eut_admin_management_log WHERE actor_id=:'actor'::uuid AND right(reason,length(:'suffix'))=:'suffix';",
    {actor:actor.id,suffix:" [lote: "+reference+"]"})===String(expected),"Correlation cardinality differs");
}
function roleCount(u,role) {
  return sql("SELECT count(*) FROM public.user_roles WHERE user_id=:'id'::uuid AND role=:'role'::public.app_role;",{id:u.id,role});
}
async function fixture(adminToken,group,offset) {
  const prefix="QA Lote "+group;
  const names={registry:prefix+" Registro",portal:prefix+" Portal",legacy:prefix+" Legado",import:prefix+" Importacao"};
  phase="seed "+group+" real technician";
  const tech=await seed("tecnico",names.portal);
  phase="seed "+group+" portal row";
  // The existing approval trigger requires a confirmed municipality and a
  // reviewed specialty. Use an active category/service from this local catalog.
  const catalog=sql("SELECT c.slug||'|'||s.slug FROM public.eut_service_categories c JOIN public.eut_service_types s ON s.category_slug=c.slug WHERE c.active AND s.active ORDER BY c.slug,s.slug LIMIT 1;");
  const [category,service]=catalog.split("|");
  check(!!category&&!!service,"Active local catalog fixture absent");
  const portalId=sql("INSERT INTO public.technicians(user_id,display_name,city,state_uf,status,specialties,service_slugs) VALUES (:'uid'::uuid,:'name','Curitiba','PR','aprovado',ARRAY[:'category'],ARRAY[:'service']) RETURNING id;",{uid:tech.id,name:names.portal,category,service});
  check(/^[0-9a-f-]{36}$/.test(portalId),"Portal fixture absent");
  phase="seed "+group+" legacy rows";
  const legacyId=900101+offset*10, importId=legacyId+1;
  for(const [id,name] of [[legacyId,names.legacy],[importId,names.import]]) {
    sql("INSERT INTO public.legacy_review_profiles(source_key,wp_post_id,wp_user_id,kind,slug,title,source_status,review_status,demo_candidate) VALUES ('wordpress_20261108',:'id'::bigint,:'id'::bigint,'candidate',:'slug',:'name','publish','pending_review',false);",{id:String(id),slug:"qa-bulk-"+id,name});
  }
  phase="seed "+group+" registry RPC";
  const nextCategory=sql("SELECT slug FROM public.eut_service_categories WHERE active AND slug<>:'category' ORDER BY slug LIMIT 1;",{category});
  const cityId=Number(sql("SELECT id::text FROM public.eut_ibge_municipalities WHERE uf='PR' AND name='Curitiba' LIMIT 1;"));
  check(!!nextCategory&&Number.isSafeInteger(cityId)&&cityId>0,"Active classification/locality fixture absent");
  const fixtureArgs=saveArgs("manual","manual:qa-bulk-"+group.toLowerCase(),names.registry,"QA fixture local");
  Object.assign(fixtureArgs._payload,{category_slugs:[category],service_slugs:[service],city_ibge_id:cityId,ddd:"41",region_approx:"Curitiba",service_modalities:["remote"]});
  const registry=await get(adminToken,"eut_admin_technician_record_save",fixtureArgs);
  check(registry.ok===true&&registry.created===true,"Registry fixture not created");
  return {prefix,names,portalId,legacyId,importId,registryId:registry.technician_id,category,service,nextCategory,cityId};
}
function checkPortal(f,status) {
  check(sql("SELECT status::text FROM public.technicians WHERE id=:'id'::uuid;",{id:f.portalId})===status,"Portal persisted state differs");
}
function checkLegacy(f,state) {
  check(sql("SELECT record_state FROM public.eut_legacy_profile_management WHERE source_key='wordpress_20261108' AND wp_post_id=:'id'::bigint;",{id:String(f.legacyId)})===state,"Legacy persisted state differs");
}
async function select(page,names) {
  for(const name of names) await page.getByRole("checkbox",{name:"Selecionar "+name,exact:true}).check();
}
const seenReferences = new Set();
async function runBulk(page,action,reason,confirmed,uncertain,skipped,category) {
  const controls=page.getByRole("group",{name:"Ações em massa",exact:true});
  await controls.getByRole("button",{name:action}).click();
  const preview=page.getByRole("list",{name:"Prévia das fichas selecionadas"});
  await preview.waitFor({state:"visible"});
  if(category) await page.getByLabel("Categoria a acrescentar").selectOption(category);
  await page.getByLabel("Motivo administrativo (obrigatório para cada alteração)").fill(reason);
  page.once("dialog",d=>d.accept());
  await page.getByRole("button",{name:"Confirmar ação em lote",exact:true}).click();
  const report=page.getByRole("region",{name:"Resultado individual do lote de técnicos"});
  await report.getByRole("button",{name:"Dispensar resultado",exact:true}).waitFor({state:"visible",timeout:45000});
  const result=await report.innerText();
  check(result.includes("Confirmadas: "+confirmed)&&result.includes("Sem confirmação: "+uncertain)&&result.includes("Não aplicáveis: "+skipped),"Receipt counters diverge");
  check((await report.getByText("Resposta auditada e estado persistido confirmados",{exact:true}).count())===confirmed,"Receipt per-item confirmed differs");
  const label=await report.getByText(/^Referência de correlação do lote:/).innerText();
  const reference=label.match(/^Referência de correlação do lote: ([cdefghijklmnpqrx]{32})$/)?.[1];
  check(reference&&!seenReferences.has(reference),"Missing or reused correlation reference");
  seenReferences.add(reference);
  const baseReason=category?reason+" — acrescentar categoria "+category:reason;
  return {report,auditedReason:baseReason+" [lote: "+reference+"]",reference};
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
  phase="seed administrator";
  const admin=await seed("admin","QA Bulk Administrator");
  phase="seed client";
  const client=await seed("cliente","QA Bulk Client");
  phase="login API identities";
  const adminSession=await login(admin), nonAdmin=await login(client);
  const fixtures=[];
  for(const [offset,group] of ["Alfa","Beta","Gama"].entries()) fixtures.push(await fixture(adminSession.token,group,offset));
  const first=fixtures[0];
  phase="negative permissions";
  const record=await registryExact(adminSession.token,first.names.registry,first.registryId);
  for(const token of [undefined,nonAdmin.token]) {
    denied(await rpc(token,"eut_admin_technician_registry_list",registryArgs(first.prefix)),"Registry read");
    denied(await rpc(token,"eut_admin_technician_record_archive",archiveArgs(record,"archive","QA negative archive")),"Registry archive");
    denied(await rpc(token,"eut_admin_technician_action",portalArgs(first.portalId,"suspender","QA negative portal")),"Portal archive");
    denied(await rpc(token,"eut_admin_legacy_action",legacyArgs(first.legacyId,"arquivar","QA negative legacy")),"Legacy archive");
    denied(await rpc(token,"eut_admin_technician_record_save",saveArgs("wordpress","wordpress_20261108:"+first.importId,first.names.import,"QA negative import")),"Registry import");
  }
  checkPortal(first,"aprovado");
  check((await registryExact(adminSession.token,first.names.registry,first.registryId)).archived===false,"Negative mutated registry");
  const browser=await chromium.launch({headless:true});
  try {
    for(const [index,width] of [390,768,1440].entries()) {
      const f=fixtures[index], q=await safeContext(browser,width);
      try {
        const p=q.page;
        phase="browser login "+width;
        const browserSession=await browserLogin(p,admin);
        await waitText(p.getByText("Administrador autenticado QA",{exact:true}));
        await p.getByPlaceholder("Buscar por nome",{exact:true}).fill(f.prefix);
        await p.getByText(/4 técnicos · página 1 de 1/).waitFor({state:"visible",timeout:30000});
        await p.getByRole("checkbox",{name:"Selecionar "+f.names.registry,exact:true}).waitFor({state:"visible"});
        phase="mixed archive "+width;
        await select(p,[f.names.registry,f.names.portal,f.names.legacy]);
        const archiveReason="QA local archive "+width;
        let {report,auditedReason,reference}=await runBulk(p,/Arquivar \/ suspender/,archiveReason,3,0,0);
        let rr=await registryExact(adminSession.token,f.names.registry,f.registryId);
        check(rr.archived===true&&rr.admin_active===false,"Registry archive state differs");
        checkPortal(f,"suspenso");checkLegacy(f,"excluido");
        for(const key of [f.registryId,f.portalId,"wordpress_20261108:"+f.legacyId])verifyAudit(admin,key,auditedReason,1);
        verifyCorrelation(admin,reference,3);
        await noOverflow(p);
        await report.getByRole("button",{name:"Dispensar resultado",exact:true}).click();
        phase="mixed restore "+width;
        await select(p,[f.names.registry,f.names.portal,f.names.legacy]);
        const restoreReason="QA local restore "+width;
        ({report,auditedReason,reference}=await runBulk(p,/Restaurar \/ reativar/,restoreReason,3,0,0));
        rr=await registryExact(adminSession.token,f.names.registry,f.registryId);
        // The pinned 20261114040437 replay restores registry records inactive.
        // Do not infer reactivation from restoration or change that SQL.
        check(rr.archived===false&&rr.admin_active===false,"Registry restored state differs from pinned replay");
        checkPortal(f,"aprovado");checkLegacy(f,"pendente");
        for(const key of [f.registryId,f.portalId,"wordpress_20261108:"+f.legacyId])verifyAudit(admin,key,auditedReason,1);
        verifyCorrelation(admin,reference,3);
        await report.getByRole("button",{name:"Dispensar resultado",exact:true}).click();
        phase="mixed import "+width;
        await select(p,[f.names.import,f.names.portal]);
        const importReason="QA local import "+width;
        ({report,auditedReason,reference}=await runBulk(p,/Cadastrar selecionados/,importReason,1,0,1));
        const rows=await get(adminSession.token,"eut_admin_technician_registry_list",registryArgs(f.names.import));
        const imported=rows.filter(row=>row.origin==="wordpress"&&row.source_id==="wordpress_20261108:"+f.importId);
        check(imported.length===1&&imported[0].admin_active===true&&imported[0].archived===false&&imported[0].contact_last4===null,"Import exact state differs");
        verifyAudit(admin,imported[0].technician_id,auditedReason,1);
        verifyAudit(admin,f.portalId,auditedReason,0);
        verifyCorrelation(admin,reference,1);
        await noOverflow(p);
        await report.getByRole("button",{name:"Dispensar resultado",exact:true}).click();
        phase="category addition "+width;
        await select(p,[f.names.registry,f.names.import,f.names.portal,f.names.legacy]);
        const categoryReason="QA local classification "+width;
        ({report,auditedReason,reference}=await runBulk(p,/Acrescentar categoria/,categoryReason,2,0,2,f.nextCategory));
        const categorized=await registryExact(adminSession.token,f.names.registry,f.registryId);
        const categorizedImport=await registryExact(adminSession.token,f.names.import,imported[0].technician_id);
        check(JSON.stringify(categorized.category_slugs)===JSON.stringify([f.category,f.nextCategory]),"Manual classification replaced or missing");
        check(JSON.stringify(categorized.service_slugs)===JSON.stringify([f.service])&&categorized.city_ibge_id===f.cityId&&categorized.ddd==="41"&&categorized.region_approx==="Curitiba","Existing fields not preserved");
        check(categorized.admin_active===false&&!categorized.archived&&categorized.contact_last4===null,"Inactive registry or contact changed");
        check(JSON.stringify(categorizedImport.category_slugs)===JSON.stringify([f.nextCategory])&&categorizedImport.service_slugs.length===0&&categorizedImport.admin_active===true&&categorizedImport.contact_last4===null,"Imported active registry not preserved");
        check(sql("SELECT array_to_string(service_modalities,',') FROM eut_moderation.admin_technician_records WHERE id=:'id'::uuid;",{id:f.registryId})==="remote","Declared modality changed");
        check(sql("SELECT count(*) FROM eut_moderation.admin_technician_record_contacts WHERE record_id IN (:'id'::uuid,:'imported'::uuid);",{id:f.registryId,imported:categorizedImport.technician_id})==="0","Unexpected contact created");
        checkPortal(f,"aprovado");checkLegacy(f,"pendente");
        verifyCorrelation(admin,reference,2);
        verifyAudit(admin,f.registryId,auditedReason,1);verifyAudit(admin,categorizedImport.technician_id,auditedReason,1);
        verifyAudit(admin,f.portalId,auditedReason,0);verifyAudit(admin,"wordpress_20261108:"+f.legacyId,auditedReason,0);
        await noOverflow(p);
        await report.getByRole("button",{name:"Dispensar resultado",exact:true}).click();
        phase="duplicate classification no-op "+width;
        await select(p,[f.names.registry,f.names.import]);
        await p.getByRole("group",{name:"Ações em massa",exact:true}).getByRole("button",{name:/Acrescentar categoria/}).click();
        await p.getByLabel("Categoria a acrescentar").selectOption(f.nextCategory);
        await p.getByLabel("Motivo administrativo (obrigatório para cada alteração)").fill("QA duplicate classification");
        check(await p.getByRole("button",{name:"Confirmar ação em lote",exact:true}).isDisabled(),"Duplicate category still executable");
        check(await p.getByText(/Já possui esta categoria/).count()===2,"Duplicate preview absent");
        check(sql("SELECT count(*) FROM public.eut_admin_management_log WHERE actor_id=:\'actor\'::uuid AND starts_with(reason, :\'prefix\');",{actor:admin.id,prefix:"QA duplicate classification"})==="0","Duplicate classification audited");
        await p.getByRole("button",{name:"Limpar seleção",exact:true}).click();
        console.log("TECHNICIAN_CATEGORY_PASS width="+width+" writes=2 skipped=2 duplicate_noop=true exact_fields=true modality_preserved=true audit_exact=true");
        if(width===390) {
          phase="stale revision and no retry";
          await select(p,[f.names.registry]);
          const current=await registryExact(adminSession.token,f.names.registry,f.registryId);
          const competitor="QA local concurrent mutation";
          await get(adminSession.token,"eut_admin_technician_record_archive",archiveArgs(current,"archive",competitor));
          const staleReason="QA local stale attempt";
          ({report,auditedReason,reference}=await runBulk(p,/Arquivar \/ suspender/,staleReason,0,1,0));
          await report.getByText(/Resposta de gravação ausente ou divergente/).waitFor({state:"visible"});
          verifyAudit(admin,f.registryId,auditedReason,0);verifyAudit(admin,f.registryId,competitor,1);
          verifyCorrelation(admin,reference,0);
          check((await registryExact(adminSession.token,f.names.registry,f.registryId)).archived===true,"Concurrent state changed by stale attempt");
          await report.getByRole("button",{name:"Dispensar resultado",exact:true}).click();
        }
        phase="logout "+width;
        await p.getByRole("button",{name:"Sair QA",exact:true}).click();
        await waitText(p.getByRole("button",{name:"Entrar QA",exact:true}));
        check(sql("SELECT count(*) FROM auth.sessions WHERE id=:'id'::uuid;",{id:browserSession.id})==="0","Session not revoked by logout");
        check(q.external.length===0&&q.errors.length===0,"Browser external requests or JS errors");
        console.log("TECHNICIAN_CORRELATION_PASS width="+width+" archive=3 restore=3 import=1 category=2 exact_audit=true distinct_reference=true");
        console.log("TECHNICIAN_BULK_PASS width="+width+" real_auth=true mixed_archive=3 mixed_restore=3 import=1 category=2 skipped=3 exact_readback=true audit_exact=true logout=true external=0 overflow=0");
      } finally { await q.ctx.close(); }
    }
  } finally { await browser.close(); }
  phase="log privacy";
  const names=execFileSync("docker",["ps","--format","{{.Names}}"],{encoding:"utf8"}).trim().split("\n").filter(n=>n.endsWith("_eut-admin-technician-bulk-a2-qa"));
  check(["db","auth","rest","kong"].every(k=>names.some(n=>n.startsWith("supabase_"+k+"_"))),"Missing disposable log source");
  for(const name of names) {
    const r=spawnSync("docker",["logs",name],{encoding:"utf8",maxBuffer:64*1024*1024,stdio:["ignore","pipe","pipe"]});
    check(r.status===0&&!r.error,"Cannot verify disposable logs");
    check(![...sensitive].some(s=>((r.stdout||"")+(r.stderr||"")).includes(s)),"Synthetic credentials appeared in logs");
  }
  check(seenReferences.size===13,"Unexpected number of distinct batches");
  check(roleCount(admin,"admin")==="1","Sole admin not preserved");
  console.log("TECHNICIAN_BULK_PASS real_permissions=true stale_revision=true no_retry=true audit=true log_privacy=true");
}
run().catch(error=>{ console.error("TECHNICIAN_BULK_FAIL phase="+phase+" reason="+(error instanceof QAFailure ? error.message : "unexpected failure; details withheld")); process.exitCode=1; });
