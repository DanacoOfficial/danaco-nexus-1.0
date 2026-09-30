// Karta 6.3: karty planów na stronie produktu mówią o zakresie pracy reklamowo –
// „5 razy więcej pracy niż w planie Osobistym” dla Pro i Grupy, bez liczby dla planu Osobistego.

import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CennikPubliczny, PlanInfo } from "../platnosci/api";
import { KartaPlanu } from "./PlanyCennika";
import { PLANY } from "./tresc";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.resetModules();
});

const zwykle = (tekst: string | null | undefined) => (tekst ?? "").replace(/[  ]/g, " ");

function plan(dane: Partial<PlanInfo>): PlanInfo {
  return {
    kod: "osobisty",
    nazwa: "Osobisty",
    opis: "",
    bezplatny: false,
    znacznik: "",
    zawartosc: [],
    kredyty_okresowo: 4000,
    okres_probny_dni: 7,
    probny: { dni: 7, przestrzen_mb: 100, kredyty: 300, skrzynki: 0, wersjonowanie: 0, synchronizacja: 0 },
    przestrzen_mb: 1024,
    skrzynki_poczty: 1,
    wersjonowanie: false,
    synchronizacja: false,
    limity: { zadania_rownolegle: 4, plik_mb: 2048, automatyzacje: 0, konta: 1 },
    cena_miesiac_gr: 8900,
    cena_rok_gr: 0,
    oplata_za_miejsce: false,
    cena_miejsca_miesiac_gr: 0,
    cena_miejsca_rok_gr: 0,
    miejsca_min: 1,
    do_kupienia: { miesiac: true, rok: false },
    ...dane,
  } as PlanInfo;
}

const CENNIK = {
  waluta: "pln",
  sprzedaz_aktywna: true,
  plany: [
    plan({}),
    plan({ kod: "pro", nazwa: "Pro", kredyty_okresowo: 20000, cena_miesiac_gr: 24900, okres_probny_dni: 0 }),
    plan({
      kod: "zespol",
      nazwa: "Grupa",
      kredyty_okresowo: 20000,
      cena_miesiac_gr: 24900,
      okres_probny_dni: 0,
      oplata_za_miejsce: true,
      cena_miejsca_miesiac_gr: 4900,
      miejsca_min: 2,
    }),
  ],
} as CennikPubliczny;

async function karta(kod: string): Promise<string> {
  vi.stubGlobal("fetch", async () =>
    new Response(JSON.stringify(CENNIK), { status: 200, headers: { "Content-Type": "application/json" } }),
  );
  const zywy = CENNIK.plany.find((pozycja) => pozycja.kod === kod);
  const { container } = render(
    <KartaPlanu
      plan={PLANY.find((pozycja) => pozycja.kod === kod)!}
      zywy={zywy}
      waluta="pln"
      sprzedaz
      adres="#"
      indeks={0}
      widoczne
    />,
  );
  // Szczegóły planu czekają na cennik: krotność pojawia się, gdy plan Osobisty jest już znany.
  if (kod !== "osobisty") await waitFor(() => expect(zwykle(container.textContent)).toContain("razy więcej pracy"));
  else await waitFor(() => expect(zwykle(container.textContent)).toContain("Miesięczny zakres pracy"));
  return zwykle(container.textContent);
}

describe("krotność zakresu na kartach planów (karta 6.3)", () => {
  it("Pro pokazuje „5 razy więcej pracy niż w planie Osobistym”", async () => {
    expect(await karta("pro")).toContain("5 razy więcej pracy niż w planie Osobistym");
  });

  it("Grupa pokazuje „5 razy więcej pracy niż w planie Osobistym”", async () => {
    expect(await karta("zespol")).toContain("5 razy więcej pracy niż w planie Osobistym");
  });

  it("Osobisty nie ma krotności, tylko miesięczny zakres pracy", async () => {
    const tekst = await karta("osobisty");
    expect(tekst).not.toContain("razy więcej pracy");
    expect(tekst).toContain("Miesięczny zakres pracy");
  });
});
