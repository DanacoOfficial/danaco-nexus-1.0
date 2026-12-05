// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/js/product-card.js
// Responsibility:   Implements product-card.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { planyZAsystentem, wymien } from "./pricing.js";

function wpisz(selektor, tekst) {
  const miejsce = document.querySelector(selektor);
  if (miejsce && tekst) miejsce.textContent = tekst;
}

/** Uzupełnia karty produktów informacją z katalogu planów; bez danych zostaje opis ogólny z HTML. */
export function uzupelnijKarty(cennik) {
  const asystent = planyZAsystentem(cennik);
  if (asystent.length) wpisz("[data-cennik-asystent]", `w planach ${wymien(asystent)}`);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
