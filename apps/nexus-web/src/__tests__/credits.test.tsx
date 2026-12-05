// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/credits.test.tsx
// Responsibility:   Implements credits.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import { Kredyty } from "../payments/credits";
import { useChat } from "../shell/use-chat";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function odpowiedz(dane: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(dane), { headers: { "content-type": "application/json" } })),
  );
}

const PELNE = { zuzycie: 0.08, stan: "w_porzadku", wyczerpane: false, bez_planu: false };

describe("panel wykorzystania dostępu", () => {
  it("pokazuje pasek po polsku, bez liczb", async () => {
    odpowiedz(PELNE);
    const { container } = render(<Kredyty />);
    await waitFor(() => expect(screen.getByRole("meter", { name: "Wykorzystanie dostępu" })).toBeTruthy());
    expect(container.textContent).toContain("Dostęp w tym okresie rozliczeniowym.");
    expect(container.textContent).not.toMatch(/\d/);
    // Kredyt jest jednostką rozliczeniową między nami a dostawcą — nie pada na ekranie.
    expect((container.textContent ?? "").toLowerCase()).not.toContain("kredyt");
  });

  it("wyczerpany dostęp mówi wprost, że zadania staną", async () => {
    odpowiedz({ ...PELNE, zuzycie: 1, stan: "wyczerpany", wyczerpane: true });
    render(<Kredyty />);
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/wyczerpał/));
  });

  it("kończący się dostęp ostrzega, zanim zadania staną", async () => {
    odpowiedz({ ...PELNE, zuzycie: 0.93, stan: "konczy_sie" });
    render(<Kredyty />);
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/dobiega końca/));
  });

  it("opis paska używa form bezosobowych", async () => {
    odpowiedz(PELNE);
    const { container } = render(<Kredyty />);
    await waitFor(() => expect(screen.getByRole("meter", { name: "Wykorzystanie dostępu" })).toBeTruthy());
    expect(container.textContent).not.toMatch(/wykorzystałeś|będziesz musiał|przedłużysz/);
  });

  it("nie pokazuje niczego o silniku ani o kontach usługodawcy", async () => {
    odpowiedz(PELNE);
    const { container } = render(<Kredyty />);
    await waitFor(() => expect(screen.getByRole("meter", { name: "Wykorzystanie dostępu" })).toBeTruthy());
    const tresc = (container.textContent ?? "").toLowerCase();
    for (const slowo of ["claude", "anthropic", "limit 5", "token", "api"]) {
      expect(tresc).not.toContain(slowo);
    }
  });
});

describe("odmowa z braku kredytów w rozmowie", () => {
  it("jest osobnym stanem, nie zwykłym błędem", async () => {
    // Rozmowa powstaje, dopiero wysłanie wiadomości kończy się odmową 402.
    vi.stubGlobal(
      "fetch",
      vi.fn(async (adres: string) =>
        String(adres).endsWith("/messages")
          ? new Response(JSON.stringify({ detail: "Środki na tym koncie się wyczerpały. Dokup dostęp albo przejdź na wyższy plan, a zadania ruszą od razu." }), {
              status: 402,
              headers: { "content-type": "application/json" },
            })
          : new Response(JSON.stringify({ id: "r1", title: "Nowa", updated_at: "", active: false }), {
              headers: { "content-type": "application/json" },
            }),
      ),
    );
    const { result } = renderHook(() => useChat({ onUnauthorized: vi.fn() }));
    await act(async () => {
      await result.current.send("policz to", []);
    });
    await waitFor(() => expect(result.current.brakKredytow).toBe(true));
    expect(result.current.error).toMatch(/się wyczerpały/);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
