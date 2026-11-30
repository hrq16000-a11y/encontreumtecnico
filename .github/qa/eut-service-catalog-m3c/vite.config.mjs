import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
const here = fileURLToPath(new URL(".", import.meta.url));
const repo = fileURLToPath(new URL("../../../", import.meta.url));
export default defineConfig({
  root: here, envDir: here, plugins: [react(), tailwind()],
  resolve: { alias: [
    { find: "../components/page-placeholder", replacement: here + "stubs.tsx" },
    { find: "@/components/sponsored-public-slot", replacement: here + "stubs.tsx" },
    { find: "@/lib/public-service-catalog.functions", replacement: here + "stubs.tsx" },
    { find: "@", replacement: repo + "src" }
  ], dedupe: ["react", "react-dom"] },
  server: { host: "127.0.0.1", port: 4181, strictPort: true, fs: { allow: [repo] }, hmr: false },
});
