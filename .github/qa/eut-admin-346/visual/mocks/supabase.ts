import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_QA_SUPABASE_URL as string;
const key = import.meta.env.VITE_QA_SUPABASE_ANON_KEY as string;

if (!url?.startsWith("http://127.0.0.1:54321") || !key) {
  throw new Error("The visual QA fixture refuses any nonlocal Supabase endpoint.");
}

export const supabase = createClient(url, key, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});
