import { createClient } from "@supabase/supabase-js";
const url = import.meta.env["VITE_EUT_QA_LOCAL_API"];
const anon = import.meta.env["VITE_EUT_QA_LOCAL_ANON"];
if (url !== "http://127.0.0.1:54321" || !anon) throw Error("Local disposable QA client required");
export const supabase = createClient(url, anon, { auth: { persistSession: true, autoRefreshToken: false } });
