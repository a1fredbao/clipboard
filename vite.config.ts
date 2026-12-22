import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    // Integrate Cloudflare Workers runtime into the Vite dev server.
    // Loads bindings and Worker settings from cloudflare.config.ts.
    // KV uses a local simulation unless remote development is configured.
    cloudflare(),
    // Standard React fast-refresh support.
    react(),
  ],
});
