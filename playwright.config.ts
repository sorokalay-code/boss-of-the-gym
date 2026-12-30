import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.BOSS_GYM_E2E_PORT ?? "4178");
const baseURL = `http://127.0.0.1:${port}/boss-of-the-gym/`;
const outDir = `dist-e2e/${port}`;

export default defineConfig({
  testDir: "./e2e",
  use: {
    ...devices["Pixel 7"],
    baseURL,
    trace: "retain-on-failure",
  },
  webServer: {
    command: `pnpm exec vite build --outDir ${outDir} && pnpm exec vite preview --outDir ${outDir} --host 127.0.0.1 --port ${port} --strictPort`,
    env: { BOSS_GYM_BASE: "/boss-of-the-gym/" },
    url: baseURL,
    timeout: 120_000,
  },
});
