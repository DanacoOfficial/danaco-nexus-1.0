// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/headers.test.ts
// Responsibility:   Implements headers.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Każdy ekran aplikacji zaczyna się nagłówkiem pierwszego stopnia.
//
// Pomiar na wydaniu 21.09.2026 (16 modułów plus adresy, których nie ma) znalazł dwa wyłomy:
// strona Płatności w stanie gotowym i ekran „ten moduł nie jest dostępny”. W obu wypadkach
// komunikat był na miejscu i po polsku — brakowało tylko nagłówka, więc czytnik ekranu nie
// miał od czego zacząć strony. Oba ekrany są trudne do zmontowania w jsdom (cała powłoka
// albo pełny cennik), więc test czyta źródło; zachowanie cennika pilnuje osobno
// `payments.test.tsx`.

import { describe, expect, it } from "vitest";
import zrodloPowloki from "../shell/workspace.tsx?raw";
import zrodloPlatnosci from "../payments/index.tsx?raw";

describe("nagłówek pierwszego stopnia tam, gdzie nie ma strony modułu", () => {
  it("ekran nieznanego modułu ma `h1`, a nie `h2`", () => {
    const i = zrodloPowloki.indexOf("Ten moduł nie jest dostępny");
    expect(i).toBeGreaterThan(-1);
    const wiersz = zrodloPowloki.slice(zrodloPowloki.lastIndexOf("\n", i), i);
    expect(wiersz).toContain("<h1");
  });

  it("pasek kompaktowy powłoki celowo **nie** jest nagłówkiem", () => {
    // Tytuł modułu w wąskim pasku powtarzał nagłówek strony modułu (i nazwę w dolnym pasku): jako `h1`
    // dawał dwa nagłówki tej samej strony, a jako tekst – tę samą nazwę dwa razy. Pasek jej nie niesie.
    expect(zrodloPowloki).not.toContain('{module?.label ?? "Moduł"}');
  });

  it("strona Płatności ma tytuł także w stanie gotowym", () => {
    // Jeden nagłówek modułu (ModuleHeader z `h1`) obejmuje wczytywanie, błąd i stan gotowy.
    expect(zrodloPlatnosci.split('<ModuleHeader title="Twój plan"').length - 1).toBe(1);
    expect(zrodloPlatnosci).not.toContain("<h1");
  });
});

describe("tytuł okna", () => {
  // `applyIndexing` zna tylko rodzaj ekranu („app”), więc każdy moduł miał ten sam tytuł.
  // Przy zainstalowanej aplikacji to tytuł w przełączniku okien systemu. Zmierzone na
  // zbudowanym interfejsie po poprawce: „Pliki – Danaco Nexus”, „Obrazy – Danaco Nexus”.
  it("powłoka dokłada do tytułu nazwę modułu albo rozmowy", () => {
    expect(zrodloPowloki).toContain("document.title = nazwaEkranu");
    expect(zrodloPowloki).toContain('module?.label ?? tytulRozmowy');
  });

  it("bez nazwy zostaje sam tytuł produktu, a nie myślnik na początku", () => {
    expect(zrodloPowloki).toContain('`${nazwaEkranu} – Danaco Nexus` : "Danaco Nexus"');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
