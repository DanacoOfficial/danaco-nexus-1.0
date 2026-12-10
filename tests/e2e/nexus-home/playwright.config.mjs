// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/e2e/nexus-home/playwright.config.mjs
// Responsibility:   Implements playwright.config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl

import { defineConfig, devices } from "@playwright/test";

const PORT_CADDY = process.env.E2E_PORT_CADDY || "19100";
const PORT_API = process.env.E2E_PORT_API || "19101";
const PORT_SMTP = process.env.E2E_PORT_SMTP || "19103";
const PORT_POCZTY = process.env.E2E_PORT_POCZTY || "19104";
// Aplikacja na innym początku adresu niż Home: na nią wolno wrócić po logowaniu i założeniu konta.
const ADRES_APLIKACJI = `http://localhost:${process.env.E2E_PORT_APLIKACJI || "19102"}`;
const DANE = process.env.E2E_DANE;
if (!DANE) throw new Error("Uruchom testy przez e2e/run.sh (ustawia katalog danych E2E_DANE).");
const BAZA = `http://127.0.0.1:${PORT_CADDY}`;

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
      command: `../../../services/nexus-home/.venv/bin/uvicorn --factory nexus_home.api.app:create_app --host 127.0.0.1 --port ${PORT_API}`,
      url: `http://127.0.0.1:${PORT_API}/api/account/state`,
      reuseExistingServer: false,
      env: {
        DANACO_NEXUS_1_HOME_DATABASE_URL: `sqlite+aiosqlite:///${DANE}/konta.db`,
        DANACO_NEXUS_1_HOME_DATA_DIR: `${DANE}/data/app`,
        DANACO_NEXUS_1_HOME_COOKIE_SECURE: "false",
        DANACO_NEXUS_1_HOME_PUBLIC_URL: BAZA,
        DANACO_NEXUS_1_HOME_RETURN_ALLOWED: JSON.stringify([ADRES_APLIKACJI]),
        DANACO_NEXUS_1_HOME_MAIL_FILE: `${DANE}/poczta-systemowa.json`,
        DANACO_NEXUS_1_HOME_MAIL_INTERVAL_S: "1",
        DANACO_NEXUS_1_HOME_MFA_KEY_FILE: `${DANE}/mfa-key`,
        SSL_CERT_FILE: `${DANE}/smtp.pem`,
      },
    },
    {
      command: [
        "mailpit --disable-version-check",
        `--smtp 127.0.0.1:${PORT_SMTP} --listen 127.0.0.1:${PORT_POCZTY} --database ${DANE}/mailpit.db`,
        `--smtp-tls-cert ${DANE}/smtp.pem --smtp-tls-key ${DANE}/smtp.key --smtp-require-starttls`,
        `--smtp-auth-file ${DANE}/smtp-passwords`,
      ].join(" "),
      url: `http://127.0.0.1:${PORT_POCZTY}/readyz`,
      reuseExistingServer: false,
    },
    {
      command: "caddy run --config Caddyfile --adapter caddyfile",
      url: `${BAZA}/login`,
      reuseExistingServer: false,
      env: {
        E2E_PORT_CADDY: PORT_CADDY,
        E2E_PORT_API: PORT_API,
        E2E_STRONA: new URL("../../../apps/nexus-home-web", import.meta.url).pathname,
        XDG_DATA_HOME: `${DANE}/caddy`,
        XDG_CONFIG_HOME: `${DANE}/caddy`,
      },
    },
  ],
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
