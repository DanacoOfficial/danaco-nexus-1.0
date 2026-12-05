// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/mail-refresh.test.tsx
// Responsibility:   Implements mail-refresh.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MailHeader } from "../modules/mail/api";
import { PocztaPage, polaczListe } from "../modules/mail/mail-page";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const naglowek = (uid: number, subject: string): MailHeader => ({
  uid,
  subject,
  from: [{ name: "", email: "jan@example.pl" }],
  to: [{ name: "", email: "jan@example.pl" }],
  date: "2026-10-06T18:00:00Z",
  seen: false,
  flagged: false,
  answered: false,
  has_attachments: false,
  size: 100,
} as unknown as MailHeader);

/** Atrapa serwera poczty: skrzynka z Odebranymi, do której można dosłać wiadomość. */
function serwer() {
  const konto = { id: "jan@example.pl", address: "jan@example.pl", name: "", label: "", signature: false };
  const stan = { odebrane: [] as MailHeader[], doDostarczenia: null as MailHeader | null };
  const json = (dane: unknown) => new Response(JSON.stringify(dane), { headers: { "Content-Type": "application/json" } });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (adres: string, opcje?: RequestInit) => {
      const metoda = opcje?.method ?? "GET";
      if (adres.includes("/stan")) return json({ configured: true, address: konto.address, accounts: [konto] });
      if (adres.includes("/foldery")) {
        const nieprzeczytane = stan.odebrane.filter((item) => !item.seen).length;
        return json([{ name: "INBOX", role: "INBOX", label: "Odebrane", messages: stan.odebrane.length, unseen: nieprzeczytane }]);
      }
      if (adres.includes("/wiadomosci")) {
        return json({ folder: "INBOX", total: stan.odebrane.length, messages: stan.odebrane, more: false });
      }
      if (adres.includes("/oczekujace") && metoda === "POST") {
        return json({ id: "p1", kind: "mail", status: "pending", payload: {} });
      }
      if (adres.includes("/wyslij/")) {
        // Wiadomość na własny adres: serwer przyjmuje ją od razu, do Odebranych trafia przy dostarczeniu.
        if (stan.doDostarczenia) stan.odebrane = [stan.doDostarczenia, ...stan.odebrane];
        return json({ id: "p1", kind: "mail", status: "done", payload: {} });
      }
      return json([]);
    }),
  );
  return stan;
}

const strona = () => render(<PocztaPage openConversation={() => undefined} openModule={() => undefined} openChat={() => undefined} />);

describe("Poczta odświeża się sama", () => {
  it("po wysłaniu wiadomości na własny adres pokazuje ją w Odebranych i podbija licznik", async () => {
    const stan = serwer();
    stan.doDostarczenia = naglowek(7, "Do siebie");
    strona();
    await screen.findAllByRole("button", { name: /Odebrane/ });
    fireEvent.click((await screen.findAllByRole("button", { name: /Nowa wiadomość/ }))[0]!);
    fireEvent.change(screen.getByPlaceholderText("adres@firma.pl, …"), { target: { value: "jan@example.pl" } });
    fireEvent.click(screen.getByRole("button", { name: /Wyślij/ }));
    // Potwierdzenie wysyłki: drugi przycisk „Wyślij” należy do okna pytania.
    const potwierdz = await screen.findByText("Wysłać wiadomość?");
    expect(potwierdz).toBeTruthy();
    const przyciski = screen.getAllByRole("button", { name: /Wyślij/ });
    fireEvent.click(przyciski[przyciski.length - 1]!);

    expect(await screen.findByText("Do siebie")).toBeTruthy();
    const odebrane = screen.getAllByRole("button", { name: /Odebrane/ })[0]!;
    expect(within(odebrane).getByText("1")).toBeTruthy();
  });

  it("nowa poczta pojawia się bez przeładowania strony", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const stan = serwer();
    strona();
    await screen.findAllByRole("button", { name: /Odebrane/ });
    stan.odebrane = [naglowek(9, "Nowa oferta")];
    await act(async () => {
      await vi.advanceTimersByTimeAsync(31_000);
    });
    expect(await screen.findByText("Nowa oferta")).toBeTruthy();
  });
});

describe("łączenie listy po odświeżeniu", () => {
  it("podmienia pierwszą stronę i zostawia doczytane starsze wiadomości", () => {
    const biezaca = [naglowek(10, "a"), naglowek(8, "b"), naglowek(3, "stara")];
    // Usunięta gdzie indziej wiadomość z zakresu pierwszej strony znika z listy.
    expect(polaczListe([naglowek(11, "usunieta"), ...biezaca], [naglowek(12, "nowa"), naglowek(10, "a")]).map((item) => item.uid)).toEqual([12, 10, 8, 3]);
    const swieza = [naglowek(12, "nowa"), naglowek(10, "a")];
    expect(polaczListe(biezaca, swieza).map((item) => item.uid)).toEqual([12, 10, 8, 3]);
    expect(polaczListe(biezaca, [])).toEqual([]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
