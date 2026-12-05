// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/__tests__/mocks.tsx
// Responsibility:   Implements mocks.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Wspólne atrapy testów podglądu: silniki edytora nie działają w jsdom.

export function atrapaWidokuKodu() {
  return {
    WidokKodu: ({ wartosc, tylkoOdczyt, etykieta, naZmiane }: { wartosc: string; tylkoOdczyt: boolean; etykieta: string; naZmiane?: (t: string) => void }) => (
      <textarea
        aria-label={etykieta}
        data-testid="kod"
        readOnly={tylkoOdczyt}
        value={wartosc}
        onChange={(e) => naZmiane?.(e.target.value)}
      />
    ),
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
