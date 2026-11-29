// Standalone QA harness, not the TanStack production build. Only the Supabase
// import is replaced with a real local SDK; actual component code/CSS/hook are reused.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('.',import.meta.url));
const repo = fileURLToPath(new URL('../../../',import.meta.url));
export default defineConfig({
  root:here, envDir:here, plugins:[react(),tailwind()],
  resolve:{alias:[
    {find:'@/integrations/supabase/client',replacement:here+'local-client.ts'},
    {find:'@',replacement:repo+'src'},
  ], dedupe:['react','react-dom']},
  server:{host:'127.0.0.1',port:4179,strictPort:true,fs:{allow:[repo]},hmr:false},
});
