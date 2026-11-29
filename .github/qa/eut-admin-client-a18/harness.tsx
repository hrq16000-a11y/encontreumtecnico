import { useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { AdminClientRecordDialog, ADMIN_CLIENT_RECORDS_ENABLED } from "@/components/admin-client-record-dialog";
import { ClientLinkProofAccept } from "@/components/client-link-proof-accept";
import { CLIENT_LINK_PROOFS_ENABLED } from "@/lib/client-link-proof-client";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import "../../../src/styles.css";

if (!ADMIN_CLIENT_RECORDS_ENABLED || !CLIENT_LINK_PROOFS_ENABLED) throw Error("Explicit local QA flags required");
function Harness() {
  const {user,roles,loading,rolesError}=useAuth();
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [error,setError]=useState(false);
  const [editor,setEditor]=useState<{id:string|null}|null>(null);
  const [id,setId]=useState("");
  async function login(event:FormEvent) {
    event.preventDefault(); setError(false);
    const {error}=await supabase.auth.signInWithPassword({email,password});
    setPassword(""); setError(!!error);
  }
  return <main className="mx-auto min-w-0 max-w-3xl p-4">
    <h1 className="text-xl font-bold">Homologação local A1.8</h1>
    {loading ? <p>Consultando sessão</p> : rolesError ? <p role="alert">Erro ao consultar papéis</p> : !user ?
      <form onSubmit={login} className="grid gap-3">
        <label>E-mail QA<input className="block w-full border p-2" value={email} onChange={e=>setEmail(e.target.value)} type="email" /></label>
        <label>Senha QA<input className="block w-full border p-2" value={password} onChange={e=>setPassword(e.target.value)} type="password" /></label>
        <button type="submit">Entrar QA</button>{error&&<p role="alert">Login local indisponível</p>}
      </form> : roles.length===1&&roles[0]==="admin" ?
        <>
          <p>Administrador autenticado QA</p>
          <button type="button" onClick={()=>setEditor({id:null})}>Abrir cadastro QA</button>
          <label className="block">UUID ficha QA<input value={id} onChange={e=>setId(e.target.value)} className="block w-full border p-2" /></label>
          <button type="button" onClick={()=>setEditor({id})}>Reabrir ficha QA</button>
          {editor&&<AdminClientRecordDialog key={editor.id||"create"} recordId={editor.id} onClose={()=>setEditor(null)} onRefresh={()=>{}} />}
        </> : roles.length===1&&roles[0]==="cliente"&&user.email_confirmed_at&&!user.is_anonymous ?
          <><p>Cliente autenticado QA</p><ClientLinkProofAccept key={user.id}/></> : <p role="alert">Papel não autorizado</p>}
  </main>;
}
createRoot(document.getElementById("root")!).render(<Harness/>);
