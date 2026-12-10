// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/js/nexus-mail-state.js
// Responsibility:   Implements nexus-mail-state.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie } from "./api.js";

/**
 * Etykieta stanu Nexus Mail na stronie głównej wynika z konfiguracji etapu (`GET /api/account/apps`, wpis
 * `DANACO_NEXUS_1_HOME_APPS_INPUTS`), tak jak na stronie produktu: „Dostępna”, gdy poczta ma adres wejścia.
 */
(async () => {
  const label = document.querySelector("[data-nexus-mail-stan]");
  if (!label) return;
  const result = await zadanie("GET", "/api/account/apps");
  const app = result.ok && Array.isArray(result.dane) ? result.dane.find((entry) => entry.kod === "nexus-mail") : null;
  if (!app || !app.dostepna) return;
  label.textContent = "Dostępna";
  label.classList.replace("stan--przygotowanie", "stan--dostepny");
})();

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
