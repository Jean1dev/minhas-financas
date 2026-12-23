import { defineConfig, devices } from "@playwright/test";

const databaseUrl = process.env.E2E_DATABASE_URL ?? "postgres://financas:financas@localhost:5433/financas_e2e";

// Exige um build pronto: pnpm build && pnpm test:e2e
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: { baseURL: "http://localhost:3100", locale: "pt-BR", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "celular", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "pnpm exec tsx tests/e2e/prepare-db.ts && pnpm exec next start -p 3100",
    url: "http://localhost:3100/login",
    reuseExistingServer: false,
    env: {
      DATABASE_URL: databaseUrl,
      BETTER_AUTH_SECRET: "segredo-usado-somente-nos-testes-123456",
      BETTER_AUTH_URL: "http://localhost:3100",
    },
  },
});
