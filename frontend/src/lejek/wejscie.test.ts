import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api";
import {
  daneWejscia,
  parametryWejscia,
  przenosParametryWejscia,
  wyczyscWejscie,
  zapamietajWejscie,
  zParametramiWejscia,
} from "./wejscie";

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
    expect(parametryWejscia("?utm_source=ads&utm_medium=cpc&x=1", "https://www.google.pl/search?q=tajne", "/wyprobuj")).toEqual({
      utm_source: "ads",
      utm_medium: "cpc",
      strona: "/wyprobuj",
      odsylajacy: "www.google.pl",
    });
    expect(parametryWejscia("", "nie-adres", "")).toBeNull();
  });

  it("migawka powstaje raz — nawigacja wewnątrz aplikacji jej nie zmienia", () => {
    expect(zapamietajWejscie()).toMatchObject({ utm_source: "Newsletter", utm_campaign: "jesien", z: "cennik-pro" });
    window.history.pushState(null, "", "/portal/cennik");
    expect(daneWejscia()).toMatchObject({ utm_campaign: "jesien", strona: "/" });
  });

  it("dopisuje parametry tylko do /wyprobuj w tej samej witrynie", () => {
    const search = "?utm_source=ads&utm_campaign=proba&z=hero";
    expect(zParametramiWejscia("/wyprobuj", search, ORIGIN)).toBe("/wyprobuj?utm_source=ads&utm_campaign=proba&z=hero");
    expect(zParametramiWejscia("/wyprobuj#start", search, ORIGIN)).toBe("/wyprobuj?utm_source=ads&utm_campaign=proba&z=hero#start");
    // Parametr już obecny w odsyłaczu ma pierwszeństwo.
    expect(zParametramiWejscia("/wyprobuj?z=stopka", search, ORIGIN)).toBe("/wyprobuj?z=stopka&utm_source=ads&utm_campaign=proba");
    for (const href of ["/portal/cennik", "/portal/konto?widok=rejestracja", "https://obca.pl/wyprobuj", "/wyprobujcie", "mailto:x@y.pl"]) {
      expect(zParametramiWejscia(href, search, ORIGIN)).toBe(href);
    }
    expect(zParametramiWejscia("/wyprobuj", "", ORIGIN)).toBe("/wyprobuj");
  });

  it("kliknięty odsyłacz na /wyprobuj niesie kampanię dalej", () => {
    zapamietajWejscie();
    const zdejmij = przenosParametryWejscia();
    // jsdom nie przechodzi między dokumentami — sprawdzamy sam adres odsyłacza po kliknięciu.
    const bezNawigacji = (zdarzenie: Event) => zdarzenie.preventDefault();
    document.addEventListener("click", bezNawigacji);
    document.body.innerHTML = '<a href="/wyprobuj"><span>Wejdź bez rejestracji</span></a><a href="/portal/oferta">Oferta</a>';
    const [wyprobuj, oferta] = Array.from(document.querySelectorAll("a"));
    wyprobuj.querySelector("span")?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    oferta.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    expect(wyprobuj.getAttribute("href")).toBe("/wyprobuj?utm_source=Newsletter&utm_campaign=jesien&z=cennik-pro");
    expect(oferta.getAttribute("href")).toBe("/portal/oferta");
    zdejmij();
    document.removeEventListener("click", bezNawigacji);
  });
});

describe("wysyłka źródła po założeniu konta", () => {
  function atrapaFetch() {
    const wywolania: { url: string; body: unknown }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit = {}) => {
        wywolania.push({ url, body: init.body ? JSON.parse(String(init.body)) : undefined });
        const tresc = url === "/api/lejek/zrodlo" ? { zapisane: false } : { username: "x", gosc: "1", email: "a@b.pl" };
        return new Response(JSON.stringify(tresc), { status: 200, headers: { "Content-Type": "application/json" } });
      }),
    );
    return wywolania;
  }

  it("konto próbne wysyła źródło z migawki karty", async () => {
    zapamietajWejscie();
    const wywolania = atrapaFetch();
    await api.gosc();
    await vi.waitFor(() => expect(wywolania.filter((w) => w.url === "/api/lejek/zrodlo")).toHaveLength(1));
    expect(wywolania.map((w) => w.url)).toEqual(["/api/auth/gosc", "/api/lejek/zrodlo"]);
    expect(wywolania[1].body).toMatchObject({ utm_source: "Newsletter", utm_campaign: "jesien", z: "cennik-pro", strona: "/" });
  });
});
