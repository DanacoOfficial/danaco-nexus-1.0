// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/js/nexus-one-state.js
// Responsibility:   Implements nexus-one-state.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { wczytajWykaz } from "./nexus-one-index.js";

/** Etykieta stanu Nexus One na stronie głównej wynika z wykazu pobrań: „Dostępny”, gdy jest wydanie. */
(async () => {
  const etykieta = document.querySelector("[data-nexus-one-stan]");
  if (!etykieta) return;
  const wersje = await wczytajWykaz();
  if (!wersje.length) return;
  etykieta.textContent = "Dostępny";
  etykieta.classList.replace("stan--przygotowanie", "stan--dostepny");
})();

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
