// Wspólne atrapy testów podglądu: silniki edytora nie działają w jsdom.
import { vi } from "vitest";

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
    PrzelacznikSilnika: () => null,
    useSilnikKodu: () => ["codemirror", vi.fn()],
  };
}
