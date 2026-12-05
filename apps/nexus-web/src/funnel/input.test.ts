// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/funnel/input.test.ts
// Responsibility:   Implements input.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  daneWejscia,
  parametryWejscia,
  przenosParametryWejscia,
  wyczyscWejscie,
  zapamietajWejscie,
  zParametramiWejscia,
} from "./input";

const ORIGIN = "http://localhost:3000";

beforeEach(() => {
  window.history.replaceState(null, "", "/?utm_source=Newsletter&utm_campaign=jesien&z=cennik-pro&inne=x");
  wyczyscWejscie();
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
  window.history.replaceState(null, "", "/");
  wyczyscWejscie();
});

describe("źródło wejścia", () => {
  it("bierze kampanię, wezwanie, stronę i samą domenę odsyłającą", () => {
    expect(parametryWejscia("?utm_source=ads&utm_medium=cpc&x=1", "https://www.google.pl/search?q=tajne", "/api/auth/home/create-account")).toEqual({
      utm_source: "ads",
      utm_medium: "cpc",
      strona: "/api/auth/home/create-account",
      odsylajacy: "www.google.pl",
    });
    expect(parametryWejscia("", "nie-adres", "")).toBeNull();
  });

  it("migawka powstaje raz — nawigacja wewnątrz aplikacji jej nie zmienia", () => {
    expect(zapamietajWejscie()).toMatchObject({ utm_source: "Newsletter", utm_campaign: "jesien", z: "cennik-pro" });
    window.history.pushState(null, "", "/portal/cennik");
    expect(daneWejscia()).toMatchObject({ utm_campaign: "jesien", strona: "/" });
  });

  it("dopisuje parametry tylko do zakładania konta w tej samej witrynie", () => {
    const search = "?utm_source=ads&utm_campaign=proba&z=hero";
    expect(zParametramiWejscia("/api/auth/home/create-account", search, ORIGIN)).toBe("/api/auth/home/create-account?utm_source=ads&utm_campaign=proba&z=hero");
    expect(zParametramiWejscia("/api/auth/home/create-account#start", search, ORIGIN)).toBe("/api/auth/home/create-account?utm_source=ads&utm_campaign=proba&z=hero#start");
    // Parametr już obecny w odsyłaczu ma pierwszeństwo.
    expect(zParametramiWejscia("/api/auth/home/create-account?z=stopka", search, ORIGIN)).toBe("/api/auth/home/create-account?z=stopka&utm_source=ads&utm_campaign=proba");
    for (const href of ["/portal/cennik", "/portal/konto?widok=rejestracja", "https://obca.pl/api/auth/home/create-account", "/api/auth/home/create-kontoo", "mailto:x@y.pl"]) {
      expect(zParametramiWejscia(href, search, ORIGIN)).toBe(href);
    }
    expect(zParametramiWejscia("/api/auth/home/create-account", "", ORIGIN)).toBe("/api/auth/home/create-account");
  });

  it("kliknięty odsyłacz zakładania konta niesie kampanię dalej", () => {
    zapamietajWejscie();
    const zdejmij = przenosParametryWejscia();
    // jsdom nie przechodzi między dokumentami — sprawdzamy sam adres odsyłacza po kliknięciu.
    const bezNawigacji = (zdarzenie: Event) => zdarzenie.preventDefault();
    document.addEventListener("click", bezNawigacji);
    document.body.innerHTML = '<a href="/api/auth/home/create-account"><span>Załóż konto</span></a><a href="/portal/oferta">Oferta</a>';
    const [zaloz, oferta] = Array.from(document.querySelectorAll("a"));
    zaloz.querySelector("span")?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    oferta.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    expect(zaloz.getAttribute("href")).toBe("/api/auth/home/create-account?utm_source=Newsletter&utm_campaign=jesien&z=cennik-pro");
    expect(oferta.getAttribute("href")).toBe("/portal/oferta");
    zdejmij();
    document.removeEventListener("click", bezNawigacji);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
