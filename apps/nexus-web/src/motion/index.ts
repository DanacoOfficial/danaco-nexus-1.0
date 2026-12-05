// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/motion/index.ts
// Responsibility:   Implements index.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Warstwa ruchu strony produktu i portalu. Arkusze wpina `src/styles.css`.

export { PasSwitu, TloNaZywo, WarstwaZiarna, type PasSwituProps, type TloNaZywoProps } from "./background-on-live";
export { ZnakRuchu, type MomentZnaku, type ZnakRuchuProps } from "./mark-motion";
export { PrzejscieWidoku, type PrzejscieWidokuProps } from "./transition-view";
export { EkranPrzejscia, type EkranPrzejsciaProps } from "./screen-transitions";
export { kaskada, useOdtwarzajWWidoku, useWidocznosc } from "./inputs";
export { otwarcieZagra, useOtwarcie } from "./opening";
export {
  klatkaZastepcza,
  wczytajTlo,
  type ModulTla,
  type NazwaTla,
  type NazwaTlaWebGL,
  type UchwytTla,
} from "./backgrounds";
export {
  NagranieStartu,
  zrodlaStartu,
  type IdStartu,
  type NagranieStartuProps,
} from "./recording-start";
// Ograniczony ruch mieszka przy preferencjach konta — to jedno źródło dla skryptu i CSS.
export { ograniczonyRuch, zastosujRuch } from "../preferences";
export { useOgraniczonyRuch } from "./limited";
export { NagranieStanu, zrodlaStanu, type IdStanu, type NagranieStanuProps } from "./recording-state";

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
