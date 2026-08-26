import path from "node:path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// `import.meta.dirname` rather than `__dirname` so the config also loads under
// Vite's native (non-bundled) config loader.
const rootDir = import.meta.dirname;

export default defineConfig(({ mode }) => {
  // Env lives at the repo root, shared with the API.
  const env = loadEnv(mode, path.resolve(rootDir, "../.."), "");

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { "@": path.resolve(rootDir, "./src") },
    },
    server: {
      port: 5173,
      // Proxying keeps the browser on one origin in development, so CORS and
      // cookies behave the same way they would behind a reverse proxy in
      // production. The client therefore calls relative /api paths.
      proxy: {
        "/api": {
          target: env.VITE_API_BASE_URL || "http://localhost:4000",
          changeOrigin: true,
        },
      },
    },
    test: {
      environment: "happy-dom",
      globals: true,
      setupFiles: "./src/test/setup.ts",
      css: false,
    },
  };
});
