// Rejestracja z każdego wezwania zakupu i z ekranu logowania, z powrotem do kasy bez drugiego logowania.

import { cleanup, fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Login } from "./components/Login";
import {
  adresRejestracji,
  adresZakupu,
  parametryKonta,
  powrotDoSerwera,
  przekierowanieDoRejestracji,
  wejscieLogowania,
} from "./rejestracja";
import { Konto } from "./portal/strony/Konto";
import { DostawcaNawigacji } from "./portal/ui";
import type { ProfilKlienta } from "./portal/api";
import zrodloSekcji from "./landing/sekcje.tsx?raw";
import zrodloWorkspace from "./shell/Workspace.tsx?raw";

const PIERWOTNE = Object.getOwnPropertyDescriptor(window, "location");
let przejscie = vi.fn();

/** Adres strony dla komponentu i podstawione przejścia — jsdom nie przechodzi między stronami. */
function podstawLokalizacje(adres: string) {
  if (PIERWOTNE) Object.defineProperty(window, "location", PIERWOTNE);
  window.history.replaceState({}, "", adres);
  const url = new URL(adres, "http://localhost:3000");
  przejscie = vi.fn();
  Object.defineProperty(window, "location", {
    configurable: true,
    value: {
      href: url.href,
      origin: url.origin,
      protocol: url.protocol,
      host: url.host,
      hostname: url.hostname,
      port: url.port,
      pathname: url.pathname,
      search: url.search,
      hash: url.hash,
      assign: przejscie,
      replace: przejscie,
      reload: vi.fn(),
    },
  });
}

beforeEach(() => podstawLokalizacje("/zaloguj"));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  if (PIERWOTNE) Object.defineProperty(window, "location", PIERWOTNE);
  window.history.replaceState({}, "", "/");
  document.head.querySelectorAll("[data-portal-seo]").forEach((element) => element.remove());
});

const KLIENT: ProfilKlienta = {
  id: "8f1f2f6a-1f3a-4a2b-9c4d-5e6f70819293",
  email: "nowy@example.com",
  name: "Anna Kowalska",
  company: "",
  plan: "start",
  email_confirmed: false,
  created_at: "2026-09-28T10:00:00+00:00",
  last_login_at: null,
};

function podstawFetch(odpowiedz: (adres: string) => unknown = () => ({ ok: true })) {
  const wywolania: { adres: string; dane: Record<string, unknown> | undefined }[] = [];
  vi.stubGlobal("fetch", async (adres: string, init: RequestInit = {}) => {
    wywolania.push({ adres, dane: init.body ? JSON.parse(String(init.body)) : undefined });
    return new Response(JSON.stringify(odpowiedz(adres)), {
      status: adres.includes("/rejestracja") ? 201 : 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  return wywolania;
}

describe("adresy dróg do rejestracji", () => {
  it("formularz rejestracji niesie bezpieczny powrót i znacznik wezwania", () => {
    const adres = new URL(adresRejestracji("/m/platnosci?plan=pro", "cennik-portalu"), "https://danaco-nexus.pl");
    expect(adres.pathname).toBe("/portal/konto");
    expect(adres.searchParams.get("widok")).toBe("rejestracja");
    expect(adres.searchParams.get("next")).toBe("/m/platnosci?plan=pro");
    expect(adres.searchParams.get("z")).toBe("cennik-portalu");
    for (const obcy of ["https://obca.example/", "//obca.example", "/\\obca"]) {
      expect(new URL(adresRejestracji(obcy), "https://x.pl").searchParams.has("next"), obcy).toBe(false);
    }
  });

  it("wezwanie zakupu idzie przez okno aplikacji, które zna sesję", () => {
    const adres = new URL(adresZakupu("osobisty", "strona-produktu"), "https://danaco-nexus.pl");
    expect(adres.pathname).toBe("/zaloguj");
    expect(adres.searchParams.get("next")).toBe("/m/platnosci?plan=osobisty");
    expect(przekierowanieDoRejestracji(adres.search)).toBe(
      adresRejestracji("/m/platnosci?plan=osobisty", "strona-produktu"),
    );
    expect(przekierowanieDoRejestracji("?next=%2Fm%2Fplatnosci")).toBeNull();
  });

  it("na /zaloguj: gość i konto próbne do rejestracji, zalogowany pod next", () => {
    const zakup = new URL(adresZakupu("pro", "cennik-portalu"), "https://x.pl").search;
    expect(wejscieLogowania(false, false, zakup)).toEqual({
      rejestracja: adresRejestracji("/m/platnosci?plan=pro", "cennik-portalu"),
    });
    expect(wejscieLogowania(true, true, zakup)).toHaveProperty("rejestracja");
    expect(wejscieLogowania(true, false, zakup)).toEqual({ powrot: "/m/platnosci?plan=pro" });
    expect(wejscieLogowania(true, false, "")).toEqual({ powrot: "/czat" });
    expect(wejscieLogowania(false, false, "?next=%2Fm%2Fplatnosci")).toBeNull();
  });

  it("logowanie aplikacji Nexus One wraca pełnym przejściem do /oauth/authorize", () => {
    const next = encodeURIComponent("/oauth/authorize?client_id=nexus-one-desktop&state=s");
    const wejscie = wejscieLogowania(true, false, `?next=${next}`);
    expect(wejscie).toEqual({ powrot: "/oauth/authorize?client_id=nexus-one-desktop&state=s" });
    expect(powrotDoSerwera("/oauth/authorize?x=1")).toBe(true);
    expect(powrotDoSerwera("/m/platnosci")).toBe(false);
  });

  it("strona konta czyta widok, powrót i znacznik z adresu", () => {
    expect(parametryKonta("?widok=rejestracja&next=%2Fm%2Fplatnosci&z=logowanie")).toEqual({
      widok: "rejestracja",
      dalej: "/m/platnosci",
      zrodlo: "logowanie",
    });
    expect(parametryKonta("?widok=cokolwiek&next=https%3A%2F%2Fobca.example").widok).toBe("");
    expect(parametryKonta("?next=https%3A%2F%2Fobca.example").dalej).toBe("");
  });
});

describe("ekran logowania", () => {
  it("prowadzi do rejestracji z zachowaniem powrotu, do odzyskiwania hasła i do wersji próbnej", () => {
    podstawLokalizacje("/zaloguj?next=%2Fm%2Fplatnosci");
    render(<Login onLoggedIn={() => {}} />);
    const zaloz = new URL(screen.getByRole("link", { name: "Załóż konto" }).getAttribute("href") ?? "", "https://x.pl");
    expect(zaloz.pathname).toBe("/portal/konto");
    expect(zaloz.searchParams.get("widok")).toBe("rejestracja");
    expect(zaloz.searchParams.get("next")).toBe("/m/platnosci");
    expect(screen.getByRole("link", { name: "Nie pamiętam hasła" }).getAttribute("href")).toBe(
      "/portal/konto?widok=odzyskiwanie",
    );
    expect(screen.getByRole("link", { name: "Wypróbuj bez rejestracji" }).getAttribute("href")).toBe("/wyprobuj");
  });

  it("stawia kursor w pustym polu loginu", () => {
    render(<Login onLoggedIn={() => {}} />);
    expect(document.activeElement).toBe(screen.getByLabelText("Nazwa użytkownika albo adres e-mail"));
  });

  it("opis pod nazwą produktu nie zostawia „i” na końcu wiersza (twarda spacja)", () => {
    render(<Login onLoggedIn={() => {}} />);
    expect(screen.getByText(/spraw codziennych/).textContent).toContain("plików i\u00a0spraw codziennych");
  });

  it("z ekranu otwartego pod adresem modułu wraca po rejestracji do tego modułu", () => {
    podstawLokalizacje("/m/platnosci?plan=pro");
    render(<Login onLoggedIn={() => {}} />);
    const zaloz = new URL(screen.getByRole("link", { name: "Załóż konto" }).getAttribute("href") ?? "", "https://x.pl");
    expect(zaloz.searchParams.get("next")).toBe("/m/platnosci?plan=pro");
  });
});

function StronaKonta({ poczatkowe = null }: { poczatkowe?: ProfilKlienta | null }) {
  const [konto, setKonto] = useState<ProfilKlienta | null>(poczatkowe);
  return (
    <DostawcaNawigacji nawiguj={() => {}}>
      <Konto konto={konto} odswiez={() => setKonto(KLIENT)} rejestracjaOtwarta pocztaDziala token="" />
    </DostawcaNawigacji>
  );
}

function wypelnijRejestracje() {
  fireEvent.change(screen.getByLabelText(/Adres e-mail/), { target: { value: "nowy@example.com" } });
  fireEvent.change(screen.getByLabelText(/Hasło/), { target: { value: "dlugie-haslo-klienta" } });
  fireEvent.click(screen.getByRole("button", { name: "Załóż konto" }));
}

describe("strona konta z wezwania zakupu", () => {
  it("otwiera od razu rejestrację i po niej wraca do kasy", async () => {
    podstawLokalizacje("/portal/konto?widok=rejestracja&next=%2Fm%2Fplatnosci%3Fplan%3Dpro&z=cennik-portalu");
    const wywolania = podstawFetch((adres) =>
      adres.includes("/rejestracja") ? { ...KLIENT, dalej: "/m/platnosci?plan=pro" } : { ok: true },
    );
    render(<StronaKonta />);
    expect(screen.getByRole("heading", { name: "Załóż konto" })).toBeTruthy();
    wypelnijRejestracje();
    await waitFor(() => expect(przejscie).toHaveBeenCalledWith("/m/platnosci?plan=pro"));
    const rejestracja = wywolania.find((w) => w.adres.endsWith("/konto/rejestracja"));
    expect(rejestracja?.dane).toMatchObject({ email: "nowy@example.com", next: "/m/platnosci?plan=pro" });
  });

  it("bez adresu powrotu pokazuje kartę „Co dalej” z dwoma krokami", async () => {
    podstawLokalizacje("/portal/konto?widok=rejestracja");
    podstawFetch((adres) => (adres.includes("/rejestracja") ? { ...KLIENT, dalej: "" } : { ok: true }));
    render(<StronaKonta />);
    wypelnijRejestracje();
    expect(await screen.findByRole("heading", { name: "Konto gotowe" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Zacznij pierwsze zadanie" }).getAttribute("href")).toBe("/czat");
    expect(screen.getByRole("link", { name: "Wybierz plan" }).getAttribute("href")).toBe("/m/platnosci");
    expect(przejscie).not.toHaveBeenCalled();
  });

  it("z paska konta próbnego uprzedza, że praca gościa nie przejdzie", () => {
    podstawLokalizacje("/portal/konto?widok=rejestracja&z=pasek-konta-probnego");
    podstawFetch();
    render(<StronaKonta />);
    expect(screen.getByText(/rozmów i plików z konta próbnego nie przenosimy/)).toBeTruthy();
  });

  it("zalogowanego klienta z adresem powrotu prowadzi wprost dalej", async () => {
    podstawLokalizacje("/portal/konto?widok=rejestracja&next=%2Fm%2Fplatnosci");
    podstawFetch();
    render(<StronaKonta poczatkowe={KLIENT} />);
    await waitFor(() => expect(przejscie).toHaveBeenCalledWith("/m/platnosci"));
  });
});

describe("wezwania zakupu i pasek konta próbnego", () => {
  it("karta planu na stronie produktu i pasek konta próbnego prowadzą do rejestracji", () => {
    expect(zrodloSekcji).toContain('adresZakupu(plan.kod, "strona-produktu")');
    expect(zrodloSekcji).not.toContain('`/zaloguj?next=${encodeURIComponent("/m/platnosci")}`');
    expect(zrodloWorkspace).toContain('adresRejestracji(null, "pasek-konta-probnego")');
  });

  it("menu paska na telefonie ma drogę do rejestracji", async () => {
    podstawLokalizacje("/portal");
    podstawFetch((adres) =>
      adres.includes("/stan")
        ? { registration_open: true, admin: false }
        : adres.includes("/sesja")
          ? { konto: null }
          : { items: [], total: 0, page: 1, pages: 1, per_page: 10 },
    );
    const { Portal } = await import("./portal/Portal");
    render(<Portal />);
    fireEvent.click(screen.getByRole("button", { name: "Otwórz menu" }));
    const telefon = screen.getByRole("link", { name: "Załóż konto" });
    expect(telefon.getAttribute("href")).toBe("/portal/konto?widok=rejestracja");
  });

  it("„Załóż konto” w nagłówku przełącza stronę logowania na rejestrację", async () => {
    // Prawdziwa lokalizacja jsdom: portal nawiguje przez history.pushState.
    if (PIERWOTNE) Object.defineProperty(window, "location", PIERWOTNE);
    window.history.replaceState({}, "", "/portal/konto");
    podstawFetch((adres) =>
      adres.includes("/stan")
        ? { registration_open: true, admin: false, poczta_dziala: true }
        : adres.includes("/sesja")
          ? { konto: null }
          : { items: [], total: 0, page: 1, pages: 1, per_page: 10 },
    );
    const { Portal } = await import("./portal/Portal");
    render(<Portal />);
    expect(await screen.findByRole("heading", { name: "Zaloguj się do portalu" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Otwórz menu" }));
    const telefon = within(document.getElementById("menu-strony") as HTMLElement).getByRole("link", { name: "Załóż konto" });
    fireEvent.click(telefon);
    expect(await screen.findByRole("heading", { name: "Załóż konto" })).toBeTruthy();
    expect(window.location.search).toBe("?widok=rejestracja");
  });

  it("wezwanie planu w cenniku portalu prowadzi przez rejestrację do wybranego planu", async () => {
    podstawLokalizacje("/portal/cennik");
    const cennik = {
      waluta: "pln",
      sprzedaz_aktywna: true,
      doladowania_gr: [],
      plany: [
        {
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
          do_kupienia: { miesiac: true, rok: false },
        },
      ],
    };
    podstawFetch(() => cennik);
    const { Cennik } = await import("./portal/strony/Cennik");
    render(
      <DostawcaNawigacji nawiguj={() => {}}>
        <Cennik />
      </DostawcaNawigacji>,
    );
    // Plan z okresem próbnym otwiera próbę – wezwanie mówi o skutku, nie o miejscu zakupu (karta 6.8).
    const kup = await screen.findByRole("link", { name: "Zacznij 7 dni próbnych" });
    expect(kup.getAttribute("href")).toBe(adresZakupu("osobisty", "cennik-portalu"));
  });
});
