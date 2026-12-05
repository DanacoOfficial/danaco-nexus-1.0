// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/account-home.test.tsx
// Responsibility:   Implements account-home.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Logowanie kontem Nexus Home: adresy tras zaplecza, ekran logowania i komunikaty nieudanego logowania.

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Login, powrotPoLogowaniu } from "./components/login";
import { ADRES_ZALOZENIA_KONTA, adresLogowania, adresPaneluKonta, komunikatLogowania, przeniesienieDoHome } from "./account-home";

afterEach(() => {
  cleanup();
  window.history.replaceState({}, "", "/");
});

function zapytanieLogowania(): URLSearchParams {
  const adres = new URL(screen.getByRole("link", { name: "Zaloguj się" }).getAttribute("href") ?? "", "https://x.pl");
  expect(adres.pathname).toBe("/api/auth/home/login");
  return adres.searchParams;
}

describe("adresy konta Nexus Home", () => {
  it("logowanie niesie tylko bezpieczny adres powrotu", () => {
    expect(adresLogowania("/m/pliki?x=1")).toBe("/api/auth/home/login?next=%2Fm%2Fpliki%3Fx%3D1");
    expect(adresLogowania(null)).toBe("/api/auth/home/login");
    expect(adresLogowania("https://obca.example/")).toBe("/api/auth/home/login");
    expect(adresLogowania("//obca.example/")).toBe("/api/auth/home/login");
  });

  it("panel konta otwiera się od wskazanej sekcji", () => {
    expect(adresPaneluKonta()).toBe("/api/auth/home/account");
    expect(adresPaneluKonta("plan")).toBe("/api/auth/home/account#plan");
    expect(ADRES_ZALOZENIA_KONTA).toBe("/api/auth/home/create-account");
  });

  it("każdy kod błędu zaplecza ma zdanie po polsku, brak kodu — pusty napis", () => {
    for (const kod of ["wygaslo", "przerwane", "niepotwierdzone", "obcy-serwer", "niedostepne", "brak-dostepu"]) {
      expect(komunikatLogowania(kod)).toMatch(/\.$/);
    }
    expect(komunikatLogowania("niedostepne")).toContain("chwilowo niedostępne");
    expect(komunikatLogowania("cos-nowego")).toBe("Logowanie nie powiodło się. Zaloguj się ponownie.");
    expect(komunikatLogowania(null)).toBe("");
  });

  it("powrót po logowaniu: ?next=, adres modułu albo nic dla samego /zaloguj", () => {
    expect(powrotPoLogowaniu("/zaloguj", "?next=%2Fm%2Fkod")).toBe("/m/kod");
    expect(powrotPoLogowaniu("/zaloguj", "?next=https%3A%2F%2Fobca.example")).toBeNull();
    expect(powrotPoLogowaniu("/zaloguj", "")).toBeNull();
    expect(powrotPoLogowaniu("/", "")).toBeNull();
    expect(powrotPoLogowaniu("/m/pliki", "?folder=a&blad=wygaslo")).toBe("/m/pliki?folder=a");
  });
});

describe("dawne strony kont portalu", () => {
  it("rejestracja prowadzi do zakładania konta, konto, panel i grupa do panelu konta Home", () => {
    expect(przeniesienieDoHome("/portal/konto", "?widok=rejestracja&next=%2Fm%2Fplatnosci")).toBe(ADRES_ZALOZENIA_KONTA);
    expect(przeniesienieDoHome("/portal/konto", "?widok=odzyskiwanie")).toBe("/api/auth/home/account");
    expect(przeniesienieDoHome("/portal/konto/", "")).toBe("/api/auth/home/account");
    expect(przeniesienieDoHome("/portal/panel", "")).toBe("/api/auth/home/account");
    expect(przeniesienieDoHome("/portal/grupa", "?zaproszenie=abc")).toBe("/api/auth/home/account");
  });

  it("nie rusza pozostałych adresów", () => {
    for (const adres of ["/", "/portal", "/portal/cennik", "/portal/konto/x", "/portal/grupa/x", "/m/platnosci", "/zaloguj"]) {
      expect(przeniesienieDoHome(adres, "?widok=rejestracja")).toBeNull();
    }
  });
});

describe("ekran logowania", () => {
  it("prowadzi do logowania w Home z powrotem i do zakładania konta, bez wejścia bez konta", () => {
    window.history.replaceState({}, "", "/zaloguj?next=%2Fm%2Fbadania");
    render(<Login />);
    expect(zapytanieLogowania().get("next")).toBe("/m/badania");
    expect(screen.getByRole("link", { name: "Załóż konto" }).getAttribute("href")).toBe("/api/auth/home/create-account");
    expect(screen.queryByRole("link", { name: /bez rejestracji/i })).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("z ekranu pod adresem modułu wraca po logowaniu do tego modułu", () => {
    window.history.replaceState({}, "", "/m/pliki?folder=raporty");
    render(<Login />);
    expect(zapytanieLogowania().get("next")).toBe("/m/pliki?folder=raporty");
  });

  it("pokazuje powód nieudanego logowania i nie przenosi go do adresu powrotu", () => {
    window.history.replaceState({}, "", "/zaloguj?blad=wygaslo&next=%2Fm%2Fkod");
    render(<Login />);
    expect(screen.getByRole("alert").textContent).toContain("Logowanie trwało zbyt długo");
    expect(zapytanieLogowania().get("next")).toBe("/m/kod");
    expect(screen.queryByRole("link", { name: "Otwórz panel konta" })).toBeNull();
  });

  it("konto bez dostępu do Nexusa dostaje odsyłacz do planu w panelu konta", () => {
    window.history.replaceState({}, "", "/zaloguj?blad=brak-dostepu");
    render(<Login />);
    expect(screen.getByRole("link", { name: "Otwórz panel konta" }).getAttribute("href")).toBe(
      "/api/auth/home/account#plan",
    );
  });

  it("opis pod nazwą produktu nie zostawia „i” na końcu wiersza (twarda spacja)", () => {
    render(<Login />);
    expect(screen.getByText(/spraw codziennych/).textContent).toContain("plików i\u00a0spraw codziennych");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
