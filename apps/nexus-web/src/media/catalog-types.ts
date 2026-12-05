// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/media/catalog-types.ts
// Responsibility:   Implements catalog-types.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Spis materiałów ruchomych. Wynik frontend/scripts/assets.py — nie edytować ręcznie.
// Źródła: promocja/film, promocja/kampania, motion/states, motion/start.

export type Zrodla = { mp4?: string; webm?: string };
export type Film = { id: string; tytul: string; opis: string; kadr: string; zrodla: Zrodla; plakat: string; napisy: Record<string, string> };
export type Kampania = Film & { temat: string };
export type Nagranie = { id: string; zrodla: Zrodla };
export type Stan = Nagranie & { rodzina: string };

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
