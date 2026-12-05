// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/settings.test.tsx
// Responsibility:   Implements settings.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Ustawienia konta: preferencje mają działać, a nie tylko się wyświetlać.

import { afterEach, describe, expect, it, beforeEach, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DOMYSLNE, preferencje, zapiszPreferencje } from "../preferences";
import { api, apiRequest } from "../api";
import { CoNowego, module as modulUstawien } from "../modules/settings";

vi.mock("../api", () => ({
  apiRequest: vi.fn(async (_metoda: string, _adres: string, cialo?: unknown) => cialo ?? {}),
  api: {
    voiceConfig: vi.fn(async () => {
      throw new Error("brak konfiguracji głosu w teście");
    }),
    logout: vi.fn(async () => ({ ok: true, wyloguj: "" })),
  },
  speakText: vi.fn(),
}));

describe("preferencje konta", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("bez zapisanych danych zwraca komplet wartości domyślnych", () => {
    expect(preferencje()).toMatchObject(DOMYSLNE);
  });

  it("zapis działa od razu lokalnie, zanim odpowie serwer", async () => {
    const obietnica = zapiszPreferencje({ wysylka: "ctrl-enter" });
    // Kopia lokalna jest ustawiona synchronicznie — przełącznik ma zadziałać pod palcem.
    expect(preferencje().wysylka).toBe("ctrl-enter");
    await obietnica;
    expect(preferencje().wysylka).toBe("ctrl-enter");
  });

  it("uzupełnia braki wartościami domyślnymi zamiast zwracać undefined", async () => {
    await zapiszPreferencje({ motyw: "light" });
    const dane = preferencje();
    expect(dane.motyw).toBe("light");
    expect(dane.modul_startowy).toBe(DOMYSLNE.modul_startowy);
  });
});

describe("co nowego", () => {
  afterEach(cleanup);

  it("pokazuje zmiany wydania i chowa nadmiar pod przyciskiem", async () => {
    const pozycje = Array.from({ length: 6 }, (_, i) => ({
      tytul: `Zmiana ${i + 1}`,
      tresc: `Opis zmiany ${i + 1}.`,
      rodzaj: "Zmieniono",
    }));
    vi.mocked(apiRequest).mockImplementation(async (_metoda: string, adres: string) =>
      adres === "/api/news" ? { pozycje, wszystkich: 6, wydanie: "2026-09-21" } : {},
    );

    render(<CoNowego />);

    expect(await screen.findByText("Zmiana 1")).toBeTruthy();
    expect(screen.queryByText("Zmiana 5")).toBeNull();
    fireEvent.click(screen.getByText(/Pokaż pozostałe \(2\)/));
    expect(screen.getByText("Zmiana 6")).toBeTruthy();
  });

  it("bez zmian w dzienniku nie pokazuje pustej sekcji", async () => {
    vi.mocked(apiRequest).mockResolvedValue({ pozycje: [], wszystkich: 0, wydanie: "" });

    const { container } = render(<CoNowego />);
    await waitFor(() => expect(container.textContent).not.toContain("Co nowego"));
  });
});

describe("konto i sesje logowania", () => {
  afterEach(cleanup);

  const PROFIL = {
    nazwa: "Ala",
    email: "ala@example.pl",
    plan: "professional",
    asystent: true,
    plany: "https://danaco-nexus.pl/account/plans",
    wlasne_konto: true,
    panel_konta: "/api/auth/home/account",
  };

  function odpowiedzi(sesje: unknown[], profil: object = PROFIL) {
    vi.mocked(apiRequest).mockImplementation(async (metoda: string, adres: string) => {
      if (adres === "/api/account/sessions") return sesje;
      if (adres === "/api/account" && metoda === "GET") return profil;
      if (adres === "/api/news") return { pozycje: [], wszystkich: 0, wydanie: "" };
      return {};
    });
  }

  it("sesje pokazują nazwę urządzenia, nie surowy User-Agent", async () => {
    odpowiedzi([
      {
        biezaca: true,
        utworzona: "2026-09-29T10:00:00Z",
        ostatnio: "2026-09-29T10:05:00Z",
        wygasa: "2026-10-29T10:00:00Z",
        adres_ip: "203.0.113.5",
        przegladarka: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36 Edg/140.0",
      },
    ]);
    const Strona = modulUstawien.Page;
    const { container } = render(<Strona openModule={() => undefined} openConversation={() => undefined} openChat={() => undefined} />);
    expect(await screen.findByText("Windows – Edge")).toBeTruthy();
    expect(container.textContent).not.toContain("Mozilla/5.0");
    expect(container.textContent).not.toContain("AppleWebKit");
  });

  it("konto pokazuje dane z Nexus Home i prowadzi do panelu konta, bez edycji w Nexusie", async () => {
    odpowiedzi([]);
    const Strona = modulUstawien.Page;
    render(<Strona openModule={() => undefined} openConversation={() => undefined} openChat={() => undefined} />);
    const zarzadzaj = await screen.findByRole("link", { name: "Zarządzaj kontem" });
    expect(zarzadzaj.getAttribute("href")).toBe("/api/auth/home/account");
    expect(screen.getByText("ala@example.pl")).toBeTruthy();
    expect(screen.getByText("Professional")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Zapisz profil" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Zmień hasło" })).toBeNull();
    expect(screen.queryByLabelText("Obecne hasło")).toBeNull();
  });

  it("pod danymi konta mówi, gdzie zmienia się nazwę, hasło i plan — tylko przy własnym koncie", async () => {
    odpowiedzi([]);
    const Strona = modulUstawien.Page;
    const { unmount } = render(<Strona openModule={() => undefined} openConversation={() => undefined} openChat={() => undefined} />);
    expect(await screen.findByText("Nazwę, hasło, plan i płatności zmienisz w panelu konta Nexus Home.")).toBeTruthy();
    unmount();
    odpowiedzi([], { ...PROFIL, wlasne_konto: false, plan: "administrator", nazwa: "", email: "" });
    render(<Strona openModule={() => undefined} openConversation={() => undefined} openChat={() => undefined} />);
    expect(await screen.findByText("Administrator instalacji")).toBeTruthy();
    expect(screen.queryByText(/zmienisz w panelu konta/)).toBeNull();
    expect(screen.queryByRole("link", { name: "Zarządzaj kontem" })).toBeNull();
  });

  it("brak nazwy i nieznany plan nie zostawiają pustych pól", async () => {
    odpowiedzi([], { ...PROFIL, nazwa: "", plan: "firmowy" });
    const Strona = modulUstawien.Page;
    render(<Strona openModule={() => undefined} openConversation={() => undefined} openChat={() => undefined} />);
    const nazwa = (await screen.findByText("Nazwa:")).nextElementSibling;
    expect(nazwa?.textContent).toBe("–");
    expect(screen.getByText("Plan:").nextElementSibling?.textContent).toBe("firmowy");
  });

  it("konto bez planu pokazuje kreskę zamiast pustego pola", async () => {
    odpowiedzi([], { ...PROFIL, plan: "" });
    const Strona = modulUstawien.Page;
    render(<Strona openModule={() => undefined} openConversation={() => undefined} openChat={() => undefined} />);
    expect((await screen.findByText("Plan:")).nextElementSibling?.textContent).toBe("–");
  });

  it("plan bez asystenta dostaje komunikat i wybór planu w Nexus Home obok panelu konta", async () => {
    odpowiedzi([], { ...PROFIL, plan: "standard", asystent: false });
    const Strona = modulUstawien.Page;
    render(<Strona openModule={() => undefined} openConversation={() => undefined} openChat={() => undefined} />);
    const wybor = await screen.findByRole("link", { name: "Wybierz plan" });
    expect(wybor.getAttribute("href")).toBe("https://danaco-nexus.pl/account/plans");
    expect(screen.getByText(/Twój plan nie obejmuje asystenta Nexus/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Zarządzaj kontem" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Załóż konto" })).toBeNull();
  });

  it("wylogowanie przechodzi pod adres wylogowania w Nexus Home", async () => {
    odpowiedzi([]);
    const przejscie = vi.fn();
    const pierwotne = Object.getOwnPropertyDescriptor(window, "location");
    Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, assign: przejscie } });
    vi.mocked(api.logout).mockResolvedValueOnce({ ok: true, wyloguj: "https://danaco-nexus.pl/oauth/end-session?x=1" });
    try {
      const Strona = modulUstawien.Page;
      render(<Strona openModule={() => undefined} openConversation={() => undefined} openChat={() => undefined} />);
      fireEvent.click(await screen.findByRole("button", { name: "Wyloguj" }));
      await waitFor(() => expect(przejscie).toHaveBeenCalledWith("https://danaco-nexus.pl/oauth/end-session?x=1"));
    } finally {
      if (pierwotne) Object.defineProperty(window, "location", pierwotne);
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
