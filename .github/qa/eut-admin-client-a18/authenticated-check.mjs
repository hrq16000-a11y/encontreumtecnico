import { randomUUID } from 'node:crypto';
import { check, http, success, reject, user, login, rpc, get, sql, remember, captureLogCheck, verifySecretFreeLog } from './local.mjs';
const admin = await user('admin','admin'), holder = await user('cliente','holder'), other = await user('cliente','other');
const a = await login(admin), h = await login(holder), o = await login(other);
const A=a.token, H=h.token, O=o.token;
const fields = (name,cityId=4125506) => ({name,cityId,email:{kind:'keep'},phone:{kind:'keep'}});
const command=(action,id,revision,changes=null,key=randomUUID())=>({_request_id:key,_action:action,_record_id:id,_expected_revision:revision,_fields:changes,_reason:'Homologação administrativa isolada'});
const cmd = 'eut_admin_client_record_command', read = 'eut_admin_client_record_get';
const find = 'eut_admin_client_link_proof_find', issue = 'eut_admin_client_link_proof_issue', accept = 'eut_client_link_proof_accept';
const finalize='eut_admin_client_link_finalize', revoke='eut_admin_client_link_proof_revoke';
const readRecord = (id)=>get(A,read,{_record_id:id});
const create = command('create',null,null,fields('Ficha sintética autenticada'));
for (const t of [null,H,O]) reject(await rpc(t,cmd,create),'Non-admin cannot create');
const pair = await Promise.all([get(A,cmd,create),get(A,cmd,create)]);
check(pair[0].record_id===pair[1].record_id && pair.filter(x=>x.idempotent===true).length===1,'Concurrent create did not replay one operation');
const id = pair[0].record_id;
const r1=await readRecord(id);
check(r1.revision===1 && r1.name==='Ficha sintética autenticada' && r1.auth_user_id===null, 'Create readback mismatch');
for(const t of [null,H,O]) reject(await rpc(t,read,{_record_id:id}),'Private ficha not readable');
reject(await http('/rest/v1/admin_client_records?select=id',{token:H}),'Private schema not exposed');
let revision=1;
for(const [action,change,active,archived] of [
  ['update',fields('Ficha sintética revisada',4106902),true,false],
  ['suspend',null,false,false],['reactivate',null,true,false],['archive',null,false,true],['restore',null,true,false],
]) {
  const result=await get(A,cmd,command(action,id,revision,change));
  revision++;
  const readback=await readRecord(id);
  check(result.revision===revision && readback.revision===revision && readback.admin_active===active && readback.archived===archived,'CRUD readback mismatch: '+action);
}
check((await readRecord(id)).name==='Ficha sintética revisada' && (await readRecord(id)).city_ibge_id===4106902,'Updated fields not persisted');
const stale=await rpc(A,cmd,command('suspend',id,1));
check(stale.status===409 && stale.data?.code==='PT409','Stale revision must reject with HTTP 409/PT409');
check((await readRecord(id)).revision===revision && (await readRecord(id)).admin_active===true,'Stale command changed record');
console.log('PASS: real Auth + PostgREST, 3 verified sessions, negative ACL, concurrent create, update, suspend/reactivate/archive/restore and exact readback');

const p={_record_id:id,_account_id:holder.id}, init={...p,_expected_revision:revision,_method:'verified_in_person',_attested:true};
reject(await rpc(H,issue,init),'Holder cannot issue');
reject(await rpc(A,issue,{...init,_attested:false}),'Explicit attestation required');
const staleIssue=await rpc(A,issue,{...init,_expected_revision:1});
check(staleIssue.status===409 && staleIssue.data?.code==='PT409','Stale issue must reject with HTTP 409/PT409');
async function newProof() {
  const issued=await get(A,issue,init);
  check(issued.state==='pending' && issued.linked===false && /^[a-f0-9]{64}$/.test(issued.secret || ''),'Invalid issue receipt');
  remember(issued.secret); verifySecretFreeLog(issued.secret);
  const lookup=await get(A,find,p);
  check(lookup.proof_id===issued.proof_id && lookup.record_revision===revision && !JSON.stringify(lookup).includes(issued.secret) && !('secret' in lookup),'Exact recovery must not return code');
  return issued;
}
function acceptance(q,confirm=true) { return {_proof_id:q.proof_id,_secret:q.secret,_confirm:confirm}; }
async function revokeProof(q) {
  await get(A,revoke,{_proof_id:q.proof_id,_confirm:true});
  check((await get(A,find,p)).state==='revoked','Revoke not confirmed');
}
const first=await newProof();
reject(await rpc(A,issue,init),'Duplicate active issuance');
reject(await rpc(O,accept,acceptance(first)),'Wrong holder');
reject(await rpc(H,accept,acceptance(first,false)),'No consent');
reject(await rpc(H,accept,{...acceptance(first),_secret:'0'.repeat(64)}),'Wrong code');
reject(await rpc(H,find,p),'Holder cannot inspect admin proof');
await revokeProof(first);
reject(await rpc(H,accept,acceptance(first)),'Revoked proof cannot accept');

const expired=await newProof();
// Time advance exclusively on the disposable fixture; no live account or hosted database.
sql("UPDATE eut_moderation.admin_client_link_proofs SET expires_at=issued_at+interval '1 millisecond' WHERE id=:'id'::uuid;",{id:expired.proof_id});
const expiredRead=await get(A,find,p);
check(expiredRead.proof_id===expired.proof_id && expiredRead.state==='expired','Expiry not recognized for latest exact proof');
reject(await rpc(H,accept,acceptance(expired)),'Expired proof cannot accept');

const abandoned=await newProof();
const accepted=await get(H,accept,acceptance(abandoned));
check(accepted.accepted===true && accepted.linked===false,'Accept must not link');
check((await get(A,find,p)).ready_for_review===true,'Live accepted proof not reviewable');
check((await readRecord(id)).auth_user_id===null,'Acceptance changed ficha identity');
reject(await rpc(H,accept,acceptance(abandoned)),'Code is single-use');
// Actual GoTrue logout rather than deleting/mock-creating Auth sessions.
success(await http('/auth/v1/logout?scope=local',{token:H,method:'POST'}),'Real GoTrue logout');
check(sql("SELECT count(*) FROM auth.sessions WHERE id=:'id'::uuid AND (not_after IS NULL OR not_after>now());",{id:h.sessionId})==='0','GoTrue logout did not invalidate original session');
const fIntent=q=>({_request_id:randomUUID(),_proof_id:q.proof_id,_record_id:id,_account_id:holder.id,_expected_revision:revision,_confirm:true});
check((await get(A,find,p)).ready_for_review===false,'Revoked holder session still reviewable');
reject(await rpc(A,finalize,fIntent(abandoned)),'Abandoned accepted proof cannot finalize');
const hNew=await login(holder);
reject(await rpc(A,finalize,fIntent(abandoned)),'New login cannot substitute original accepted session');
await revokeProof(abandoned);

const finalProof=await newProof();
check((await get(hNew.token,accept,acceptance(finalProof))).linked===false,'Second consent is not link');
const intent=fIntent(finalProof);
const staleLink=await rpc(A,finalize,{...intent,_expected_revision:1});
check(staleLink.status===409 && staleLink.data?.code==='PT409','Stale link must reject with HTTP 409/PT409');
reject(await rpc(hNew.token,finalize,intent),'Holder cannot finalize');
reject(await rpc(A,finalize,{...intent,_confirm:false}),'Admin confirmation required');
// The first response may be lost; replay exact UUID and payload, concurrently.
const result=await Promise.all([get(A,finalize,intent),get(A,finalize,intent)]);
check(result.every(x=>x.linked===true && x.record_id===id && x.account_id===holder.id && x.revision===revision+1) &&
  result.filter(x=>x.idempotent===true).length===1,'Finalize exact replay failed');
reject(await rpc(A,finalize,{...intent,_account_id:other.id}),'Divergent same-key replay');
const linked=await readRecord(id), consumed=await get(A,find,p);
check(linked.auth_user_id===holder.id && linked.account_exists===true && linked.revision===revision+1 &&
  consumed.state==='consumed' && consumed.linked===true,'Link readback mismatch');
const list=await get(A,'eut_admin_users_unified_360',{_search:id,_role:'cliente',_state:'todos',_limit:50,_after_name:null,_after_key:null});
check(list.total===1 && list.items.length===1 && list.items[0].user_key==='account:'+holder.id &&
  list.items[0].linked_client?.record_id===id,'Linked identity not uniquely projected');
check(sql("SELECT count(*) FROM public.eut_admin_management_log WHERE action='link_finalized' AND target_key='client-record:'||:'id';",{id})==='1','Duplicate audit for replay');
check(sql("SELECT count(*) FROM public.user_roles WHERE user_id=:'id'::uuid AND role='cliente';",{id:holder.id})==='1','Holder role changed');
for(const q of [first,expired,abandoned,finalProof]) verifySecretFreeLog(q.secret);
captureLogCheck();
console.log('PASS: wrong holder/consent/code denied; revoke/expiry; real logout + new session cannot substitute acceptance; exact concurrent finalization; one linked directory row; audit and local service logs contain no tested secrets');
