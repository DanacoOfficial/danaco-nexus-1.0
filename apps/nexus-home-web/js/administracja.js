// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
import { przejdz, adresZNext } from "./api.js";
import { zamontuj as zamontujLejek } from "../komponenty/panel-lejek/panel-lejek.js";

// Panel administracji Home (`/administracja`): dostęp ma konto z `NEXUS_HOME_ADMINISTRATORZY`, resztę odsyła zaplecze (403, 404).
zamontujLejek(document.querySelector('[data-komponent="panel-lejek"]'), {
  wylogowano: () => przejdz(adresZNext("/zaloguj", "/administracja"), "/zaloguj"),
}).odswiez();
