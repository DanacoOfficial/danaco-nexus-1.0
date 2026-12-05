// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/js/administration.js
// Responsibility:   Implements administration.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { przejdz, adresZNext } from "./api.js";
import { zamontuj as zamontujLejek } from "../components/panel-funnel/panel-funnel.js";

// Panel administracji Home (`/administration`): dostęp ma konto z `DANACO_NEXUS_1_HOME_ADMINISTRATORZY`, resztę odsyła zaplecze (403, 404).
zamontujLejek(document.querySelector('[data-komponent="panel-funnel"]'), {
  wylogowano: () => przejdz(adresZNext("/login", "/administration"), "/login"),
}).odswiez();

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
