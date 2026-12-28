import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwind()],
  server: {
    host: true,
    port: 5174,
    strictPort: true,
    proxy: {
      "/api/v2": loadEnv("development", ".", "PLATFORM_PROXY").PLATFORM_PROXY || "http://127.0.0.1:3309",
      "/api": "http://127.0.0.1:8765",
      "/media": "http://127.0.0.1:8765",
      "/ws": { target: "ws://127.0.0.1:8765", ws: true },
    },
  },
});
