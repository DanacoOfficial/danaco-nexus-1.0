import { defineConfig, devices } from "@playwright/test";

const PORT_BRAMY = process.env.E2E_PORT_BRAMY || "19100";
const PORT_API = process.env.E2E_PORT_API || "19101";
// Aplikacja na innym początku adresu niż Home: na nią wolno wrócić po logowaniu i założeniu konta.
const ADRES_APLIKACJI = `http://localhost:${process.env.E2E_PORT_APLIKACJI || "19102"}`;
const DANE = process.env.E2E_DANE;
if (!DANE) throw new Error("Uruchom testy przez e2e/uruchom.sh (ustawia katalog danych E2E_DANE).");
const BAZA = `http://127.0.0.1:${PORT_BRAMY}`;

export default defineConfig({
  testDir: "./tests",
  timeout: 20_000,
  expect: { timeout: 5_000 },
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: Number(process.env.PW_WORKERS || 2),
  reporter: [["list"]],
  outputDir: `${DANE}/artefakty`,
  use: { baseURL: BAZA, locale: "pl-PL", trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "telefon", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      command: `../.venv/bin/uvicorn --factory nexus_home.api.app:create_app --host 127.0.0.1 --port ${PORT_API}`,
      url: `http://127.0.0.1:${PORT_API}/api/konto/stan`,
      reuseExistingServer: false,
      env: {
        NEXUS_HOME_DATABASE_URL: `sqlite+aiosqlite:///${DANE}/konta.db`,
        NEXUS_HOME_DATA_DIR: `${DANE}/dane/app`,
        NEXUS_HOME_COOKIE_SECURE: "false",
        NEXUS_HOME_PUBLIC_URL: BAZA,
        NEXUS_HOME_POWROT_DOZWOLONE: JSON.stringify([ADRES_APLIKACJI]),
      },
    },
    {
      command: "caddy run --config Caddyfile --adapter caddyfile",
      url: `${BAZA}/zaloguj`,
      reuseExistingServer: false,
      env: {
        E2E_PORT_BRAMY: PORT_BRAMY,
        E2E_PORT_API: PORT_API,
        E2E_STRONA: new URL("../strona", import.meta.url).pathname,
        XDG_DATA_HOME: `${DANE}/caddy`,
        XDG_CONFIG_HOME: `${DANE}/caddy`,
      },
    },
  ],
});
