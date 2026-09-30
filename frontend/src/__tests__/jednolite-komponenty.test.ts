// Jednolite komponenty (karta 11.5, audyt 7.11): potwierdzenia, pytania, listy wyboru i pola
// wyboru idą przez bibliotekę aplikacji, nie przez okna przeglądarki ani natywne kontrolki.
//
// W projekcie nie ma lintera, więc regułę pilnuje ten test: skanuje źródła `src/**` i szuka
// `window.prompt`, `window.confirm`, natywnego `<select` oraz natywnego pola wyboru.

import { describe, expect, it } from "vitest";

/** Katalogi i pliki, które reguła obejmuje z innych powodów. */
const WYLACZONE = [
  "landing/", // strona produktu (G2)
  "portal/", // portal (G2)
  "dane/", // dane generowane
  "ruch/", // pakiet ruchu
  "ui/", // sama biblioteka: tu żyją kontrolki
  "__tests__/",
  ".test.",
  "pwa.ts", // okno aktualizacji zależne od przeglądarki
];

/** Jawna lista tymczasowa: miejsca migruje inny wykonawca; każdy wpis znika razem z jego zmianą. */
const TYMCZASOWE = [
  "modules/pliki/", // usuwa W3 (karta 8.4)
  "modules/cloud/", // usuwa W3 (karta 8.4)
  "modules/kod/", // usuwa G3
  "components/Sidebar.tsx", // usuwa W1 (karta 11.5)
];

/** Miejsca, w których przycisk główny ma jeszcze własny wygląd; każde należy do innego wykonawcy. */
const TYMCZASOWE_PRZYCISKI = [
  ...TYMCZASOWE,
  "shell/Workspace.tsx", // W1 (karta 11.10, wiersz Workspace)
  "platnosci/PasekPlanu.tsx", // W1 (karta 11.10, pasek dostępu)
];

const WZORCE: Array<{ nazwa: string; wzorzec: RegExp }> = [
  { nazwa: "window.prompt", wzorzec: /window\.prompt\s*\(/ },
  { nazwa: "window.confirm", wzorzec: /window\.confirm\s*\(/ },
  { nazwa: "natywny <select>", wzorzec: /<select[\s>]/ },
  { nazwa: "natywne pole wyboru", wzorzec: /type=["']checkbox["']/ },
];

interface Modul {
  readdirSync: (sciezka: string, opcje: { withFileTypes: true }) => Array<{ name: string; isDirectory: () => boolean }>;
  readFileSync: (sciezka: string, kodowanie: "utf-8") => string;
}

async function pliki(): Promise<Array<{ sciezka: string; tresc: string }>> {
  // Import przez zmienną: tsconfig aplikacji nie ma typów Node, a test biegnie wyłącznie w vitest.
  const nazwa = "node:fs";
  const fs = (await import(/* @vite-ignore */ nazwa)) as Modul;
  const wynik: Array<{ sciezka: string; tresc: string }> = [];
  const przejdz = (katalog: string) => {
    for (const wpis of fs.readdirSync(`src/${katalog}`, { withFileTypes: true })) {
      const wzgledna = `${katalog}${wpis.name}`;
      if (wpis.isDirectory()) przejdz(`${wzgledna}/`);
      else if (/\.tsx?$/.test(wpis.name)) wynik.push({ sciezka: wzgledna, tresc: fs.readFileSync(`src/${wzgledna}`, "utf-8") });
    }
  };
  przejdz("");
  return wynik;
}

const wylaczony = (sciezka: string) => WYLACZONE.some((wpis) => sciezka.includes(wpis));
const tymczasowy = (sciezka: string) => TYMCZASOWE.some((wpis) => sciezka.startsWith(wpis));

describe("jednolite komponenty", () => {
  it("źródła aplikacji nie używają okien przeglądarki ani natywnych list i pól wyboru", async () => {
    const naruszenia: string[] = [];
    for (const { sciezka, tresc } of await pliki()) {
      if (wylaczony(sciezka) || tymczasowy(sciezka)) continue;
      tresc.split("\n").forEach((wiersz, numer) => {
        const czysty = wiersz.trimStart();
        if (czysty.startsWith("//") || czysty.startsWith("*") || czysty.startsWith("/*")) return;
        for (const { nazwa, wzorzec } of WZORCE) {
          if (wzorzec.test(wiersz)) naruszenia.push(`${sciezka}:${numer + 1} – ${nazwa}`);
        }
      });
    }
    expect(naruszenia, `poza biblioteką: ${naruszenia.join("; ")}`).toEqual([]);
  });

  it("przycisk główny to ui/Button, a nie <button> z własnym tłem akcentu", async () => {
    // Trzy klienty pisali przyciski po swojemu: w aplikacji było jedenaście wariantów wysokości,
    // promienia i pisma. Przycisk z tłem akcentu ma być `<Button variant="primary">` (rozmiar sm albo md).
    const naruszenia: string[] = [];
    for (const { sciezka, tresc } of await pliki()) {
      if (wylaczony(sciezka) || TYMCZASOWE_PRZYCISKI.some((wpis) => sciezka.startsWith(wpis))) continue;
      for (const tag of tresc.match(/<button\b[^>]*?(?:=>[^>]*?)*>/gs) ?? []) {
        if (/bg-accent-fill|bg-accent(?![-\w])/.test(tag)) {
          naruszenia.push(`${sciezka}: ${tag.replace(/\s+/g, " ").slice(0, 90)}`);
        }
      }
    }
    expect(naruszenia, `własne przyciski główne: ${naruszenia.join("; ")}`).toEqual([]);
  });

  it("lista tymczasowa zawiera tylko miejsca, które naprawdę jeszcze łamią regułę", async () => {
    // Gdy wykonawca zmigruje moduł, wpis musi zniknąć z listy – inaczej reguła miałaby dziurę.
    const wszystkie = await pliki();
    for (const wpis of TYMCZASOWE) {
      const lamiace = wszystkie.filter(
        ({ sciezka, tresc }) => sciezka.startsWith(wpis) && WZORCE.some(({ wzorzec }) => wzorzec.test(tresc)),
      );
      expect(lamiace.length, `wpis „${wpis}” jest zbędny – nic tam już nie łamie reguły`).toBeGreaterThan(0);
    }
  });

  it("wyłączone katalogi istnieją, więc reguła nie jest martwa", async () => {
    const wszystkie = await pliki();
    for (const wpis of ["landing/", "portal/", "ui/"]) {
      expect(wszystkie.some(({ sciezka }) => sciezka.includes(wpis)), wpis).toBe(true);
    }
    expect(wszystkie.filter(({ sciezka }) => !wylaczony(sciezka)).length).toBeGreaterThan(50);
  });
});
