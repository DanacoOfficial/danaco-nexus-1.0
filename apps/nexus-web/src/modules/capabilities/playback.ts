// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/capabilities/playback.ts
// Responsibility:   Implements playback.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Bezpieczne uruchomienie nagrania.
//
// `HTMLMediaElement.play()` zwraca obietnicę dopiero od pewnych wersji przeglądarek,
// a w środowisku testowym (jsdom) nie zwraca nic. Wywołanie `.catch` wprost kończy się
// wtedy wyjątkiem, więc opakowujemy wynik.

export function odtworz(element: HTMLMediaElement): void {
  void Promise.resolve(element.play()).catch(() => undefined);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
