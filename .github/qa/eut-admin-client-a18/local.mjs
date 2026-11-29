// Only a fresh runner-local Supabase project. Never print or persist credentials/codes.
import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
export const folder = '.github/qa/eut-admin-client-a18';
export function check(condition, message) {
  if (!condition) throw Error(message);
}
const envText = execFileSync('supabase', ['status','-o','env'], {
  cwd: folder, encoding: 'utf8', stdio: ['ignore','pipe','pipe'],
});
const env = Object.fromEntries(envText.split(/\r?\n/).filter(v => v.includes('=')).map(v => {
  const i = v.indexOf('='); return [v.slice(0,i),v.slice(i+1).replace(/^"|"$/g,'')];
}));
export const url = env.API_URL;
export const anon = env.ANON_KEY;
const service = env.SERVICE_ROLE_KEY;
check(url === 'http://127.0.0.1:54321' && !!anon && !!service, 'FAIL CLOSED: local API and ephemeral keys required');
const pg = new URL(env.DB_URL || 'http://invalid.invalid');
check(pg.hostname === '127.0.0.1' && pg.port === '54322' && pg.pathname === '/postgres',
  'FAIL CLOSED: local DB required');
const pgEnv = { ...process.env, PGHOST:'127.0.0.1', PGPORT:'54322', PGUSER:'postgres', PGPASSWORD:'postgres', PGDATABASE:'postgres',
  PGOPTIONS:'-c eut.qa_a18=local-disposable' };
export function sql(query, vars = {}) {
  try {
    return execFileSync('psql', ['-X','-Aqt','-v','ON_ERROR_STOP=1', ...Object.entries(vars).flatMap(([k,v]) => ['-v', k+'='+v])],
      { input:query, encoding:'utf8', env:pgEnv, stdio:['pipe','pipe','pipe'] }).trim();
  } catch { throw Error('Local SQL assertion/seed failed (details suppressed)'); }
}
const sensitive = new Set([anon,service]);
export function remember(value) { if (typeof value === 'string' && value.length >= 12) sensitive.add(value); }
export async function http(path, { token, method='GET', body, key=anon } = {}) {
  check(path.startsWith('/auth/v1/') || path.startsWith('/rest/v1/'), 'Local API path only');
  let response;
  try { response = await fetch(url+path, { method,
    headers: { apikey:key, authorization:'Bearer '+(token || key), 'content-type':'application/json' },
    ...(body === undefined ? {} : { body:JSON.stringify(body) }), signal:AbortSignal.timeout(15000) }); }
  catch { throw Error('Local gateway request failed'); }
  let data = null;
  try { data = await response.json(); } catch { /* empty response */ }
  return { status:response.status, data };
}
export function success(response, context) {
  check(response.status >= 200 && response.status < 300, context+': HTTP '+response.status);
  return response.data;
}
export function reject(response, context) { check(response.status >= 400 && response.status < 500, context+': expected refusal, HTTP '+response.status); }
export async function user(role, kind) {
  const email = 'eut-a18-'+kind+'-'+randomUUID().slice(0,8)+'@example.invalid';
  const password = 'Local_A18_'+randomUUID()+'!';
  remember(password);
  const u = success(await http('/auth/v1/admin/users',{ key:service, token:service, method:'POST',
    body:{ email,password,email_confirm:true } }), 'Create synthetic GoTrue user');
  check(/^[0-9a-f-]{36}$/.test(u?.id || ''), 'Synthetic Auth UUID missing');
  sql("INSERT INTO public.user_roles(user_id,role) VALUES (:'id'::uuid,:'role'::public.app_role);", {id:u.id,role});
  return { id:u.id,email,password };
}
export async function login(u) {
  const s = success(await http('/auth/v1/token?grant_type=password',{ method:'POST',body:{email:u.email,password:u.password} }), 'Real GoTrue login');
  check(!!s?.access_token && !!s?.refresh_token,'No issued session');
  remember(s.access_token); remember(s.refresh_token);
  const me = success(await http('/auth/v1/user',{token:s.access_token}),'Verify real GoTrue user');
  check(me.id === u.id && !!me.email_confirmed_at,'Wrong or unverified account');
  const claims = JSON.parse(Buffer.from(s.access_token.split('.')[1],'base64url').toString('utf8'));
  check(claims.sub === u.id && claims.role === 'authenticated' && /^[0-9a-f-]{36}$/.test(claims.session_id || ''),'Real session_id missing');
  check(sql("SELECT count(*) FROM auth.sessions WHERE id=:'session'::uuid AND user_id=:'id'::uuid;",{session:claims.session_id,id:u.id})==='1','JWT session not found in real Auth DB');
  return { token:s.access_token,sessionId:claims.session_id };
}
export const rpc = (token,name,body) => http('/rest/v1/rpc/'+name,{token,method:'POST',body});
export const get = (token,name,body) => rpc(token,name,body).then(r=>success(r,name));
export function captureLogCheck() {
  // Scan only containers uniquely named for this disposable stack. Never print raw logs.
  const names = execFileSync('docker',['ps','--format','{{.Names}}'],{encoding:'utf8'}).trim().split('\n')
    .filter(name=>name.endsWith('_eut-admin-client-qa-a18'));
  check(['db','auth','rest','kong'].every(k=>names.some(n=>n.startsWith('supabase_'+k+'_'))),'Missing isolated DB/Auth/REST/gateway log source');
  for (const name of names) {
    const result=spawnSync('docker',['logs',name],{encoding:'utf8',maxBuffer:64*1024*1024,stdio:['ignore','pipe','pipe']});
    check(result.status===0 && !result.error,'Cannot verify isolated service logs');
    const log=(result.stdout||'')+(result.stderr||'');
    // Service bootstrap may announce the local public API keys; only user credentials,
    // proof codes and issued access/refresh tokens are privacy assertions.
    check(![...sensitive].filter(value=>value!==anon&&value!==service).some(value=>log.includes(value)),'Sensitive value appeared in isolated service logs');
  }
}
export function verifySecretFreeLog(secret) {
  const audit = sql("SELECT coalesce(jsonb_agg(to_jsonb(l)),'[]'::jsonb)::text FROM public.eut_admin_management_log l;");
  check(!audit.includes(secret),'Proof secret entered administrative audit');
}
