// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/address-app.test.ts
// Responsibility:   Implements address-app.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Od 23.09.2026 „/” jest stroną produktu, a okno aplikacji stoi pod `/czat`.
//
// Powłoka miała kilka nawigacji w postaci `chat.currentId ? "/c/…" : "/"`: po zamknięciu
// rozmowy albo wejściu w Czat i Głos bez otwartej rozmowy zalogowany lądował na stronie
// produktu. Test czyta źródła, bo te ścieżki odpalają się dopiero w pełnym oknie z sesją.

import { describe, expect, it } from "vitest";
import zrodloApp from "../app.tsx?raw";
import zrodloSidebar from "../components/sidebar.tsx?raw";
import zrodloWorkspace from "../shell/workspace.tsx?raw";

const NAWIGACJA_DO_KORZENIA = /navigate\([^;]*?(?:"\/"|'\/')/g;

describe("okno aplikacji nie odsyła na stronę produktu", () => {
  it.each([
    ["App.tsx", zrodloApp],
    ["workspace.tsx", zrodloWorkspace],
    ["sidebar.tsx", zrodloSidebar],
  ])("%s nie nawiguje do „/”", (_nazwa, zrodlo) => {
    expect(zrodlo.match(NAWIGACJA_DO_KORZENIA) ?? []).toEqual([]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
