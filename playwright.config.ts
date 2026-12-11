import { defineConfig, devices } from "@playwright/test";
import path from "node:path";
import { rmSync } from "node:fs";

// E2E: lokal DEMO rejimda, alohida ma'lumotlar papkasi bilan (.demo-data-e2e).
export const E2E_DATA_DIR = path.resolve(".demo-data-e2e");
const PORT = 3100;

// Toza demo baza. webServer globalSetup'dan OLDIN ishga tushgani uchun tozalash shu yerda.
// Config worker jarayonlarida ham yuklanadi — env flag orqali faqat bir marta.
if (!process.env.PW_KEEP_DATA) {
  rmSync(E2E_DATA_DIR, { recursive: true, force: true });
  process.env.PW_KEEP_DATA = "1";
}

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", viewport: { width: 1366, height: 768 } },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 768 } } }],
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: { APP_MODE: "demo", DEMO_DATA_DIR: E2E_DATA_DIR, NEXT_DIST_DIR: ".next-e2e" },
  },
});
