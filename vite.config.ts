import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { VitePWA } from "vite-plugin-pwa";

const base = process.env.BOSS_GYM_BASE ?? "/";

export default defineConfig({
  base,
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/node_modules/zod/")) return "validation";
          if (id.includes("/node_modules/dexie/")) return "storage";
          if (id.includes("/node_modules/@tanstack/")) return "router";
        },
      },
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      manifest: {
        id: base,
        name: "Boss of the Gym",
        short_name: "Boss of the Gym",
        description: "Дневник силовых тренировок",
        lang: "ru",
        display: "standalone",
        start_url: base,
        scope: base,
        theme_color: "#141619",
        background_color: "#141619",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          {
            src: "icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
        ],
      },
      workbox: {
        clientsClaim: true,
        globPatterns: ["**/*.{html,js,css,png,woff2,svg}"],
        navigateFallback: `${base}index.html`,
      },
    }),
  ],
  test: { include: ["src/**/*.test.ts"] },
});
