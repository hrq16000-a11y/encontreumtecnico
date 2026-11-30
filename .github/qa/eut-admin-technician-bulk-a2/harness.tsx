import { useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { createRootRoute, createRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { AdminTechnicianUnifiedDirectory } from "@/components/admin-technician-unified-directory";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import "../../../src/styles.css";

function Harness() {
  const {user,roles,loading,rolesError} = useAuth();
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [error,setError] = useState(false);
  async function login(event:FormEvent) {
    event.preventDefault(); setError(false);
    const { error } = await supabase.auth.signInWithPassword({email,password});
    setPassword(""); setError(!!error);
  }
  return <main className="mx-auto min-w-0 max-w-6xl px-3 py-4 sm:px-6">
    <h1 className="text-xl font-bold">Admin 360 — lote técnico QA</h1>
    {loading ? <p>Consultando sessão QA</p> : rolesError ? <p role="alert">Erro de papéis QA</p> : !user ?
      <form onSubmit={login} className="grid gap-3">
        <label>E-mail QA<input value={email} type="email" onChange={e=>setEmail(e.target.value)} className="block border p-2 w-full"/></label>
        <label>Senha QA<input value={password} type="password" onChange={e=>setPassword(e.target.value)} className="block border p-2 w-full"/></label>
        <button type="submit">Entrar QA</button>
        {error && <p role="alert">Falha de login local</p>}
      </form> : roles.includes("admin") && user.email_confirmed_at && !user.is_anonymous ?
      <>
        <p>Administrador autenticado QA</p>
        <nav className="flex flex-wrap gap-3 py-3">
          <button type="button" onClick={()=>void supabase.auth.signOut({scope:"local"})}>Sair QA</button>
        </nav>
        <AdminTechnicianUnifiedDirectory adminOwnerId={user.id}/>
      </> : <p role="alert">Papel não autorizado QA</p>}
  </main>;
}
// Real TanStack Link context, but no public page, analytics or portal server loader.
const root = createRootRoute({ component: Harness });
const index = createRoute({ getParentRoute:()=>root, path:"/", component:()=>null });
const admin = createRoute({ getParentRoute:()=>root, path:"/admin/$secao", component:()=>null });
const router = createRouter({ routeTree:root.addChildren([index,admin]), defaultPreload:false });
createRoot(document.getElementById("root")!).render(<RouterProvider router={router}/>);
