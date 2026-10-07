// Projekt dokumentów 1.4: składa się na wersji obowiązującej, nie trafia na strony portalu przed
// akceptacją i zawiera zmiany, których wymagają zadania planu napraw.

import { describe, expect, it } from "vitest";
import { COOKIES, POLITYKA_PRYWATNOSCI, REGULAMIN, type DokumentPrawny } from "./tresc-prawna";
import {
  COOKIES_PROJEKT,
  OBOWIAZUJE_OD_PROJEKTU,
  POLITYKA_PRYWATNOSCI_PROJEKT,
  REGULAMIN_PROJEKT,
  WERSJA_PROJEKTU,
  ZMIANY,
} from "./tresc-prawna-projekt";
import zrodloRegulaminu from "./strony/Regulamin.tsx?raw";
import zrodloPolityki from "./strony/Prywatnosc.tsx?raw";
import zrodloCookies from "./strony/Cookies.tsx?raw";
import zrodloPortalu from "./Portal.tsx?raw";

function calosc(dokument: DokumentPrawny): string {
  return dokument.sekcje.map((sekcja) => `${sekcja.tytul}\n${sekcja.tresc}`).join("\n");
}

function sekcja(dokument: DokumentPrawny, id: string): string {
  const znaleziona = dokument.sekcje.find((pozycja) => pozycja.id === id);
  if (!znaleziona) throw new Error(`Brak rozdziału ${id}`);
  return znaleziona.tresc;
}

describe("projekt dokumentów 1.4 — bezpieczeństwo publikacji", () => {
  it("nie jest importowany przez żadną stronę portalu", () => {
    for (const zrodlo of [zrodloRegulaminu, zrodloPolityki, zrodloCookies, zrodloPortalu]) {
      expect(zrodlo).not.toContain("tresc-prawna-projekt");
    }
  });

  it("strony pokazują wersję obowiązującą, a projekt ma własny numer i datę do ustalenia", () => {
    for (const dokument of [REGULAMIN, POLITYKA_PRYWATNOSCI, COOKIES]) {
      expect(dokument.wersja).not.toBe(WERSJA_PROJEKTU);
    }
    for (const dokument of [REGULAMIN_PROJEKT, POLITYKA_PRYWATNOSCI_PROJEKT, COOKIES_PROJEKT]) {
      expect(dokument.wersja).toBe(WERSJA_PROJEKTU);
      expect(dokument.obowiazujeOd).toBe(OBOWIAZUJE_OD_PROJEKTU);
    }
  });

  it("każda zmiana ma zadanie i powód, a rozdziały zostają te same", () => {
    for (const zmiana of ZMIANY) {
      expect(zmiana.zadanie, zmiana.stare).toMatch(/^[ZS]\d{2}$/);
      expect(zmiana.powod.trim().length, zmiana.stare).toBeGreaterThan(10);
      expect(zmiana.nowe, zmiana.stare).not.toBe(zmiana.stare);
    }
    expect(REGULAMIN_PROJEKT.sekcje.map((s) => s.id)).toEqual(REGULAMIN.sekcje.map((s) => s.id));
    expect(POLITYKA_PRYWATNOSCI_PROJEKT.sekcje.map((s) => s.id)).toEqual(
      POLITYKA_PRYWATNOSCI.sekcje.map((s) => s.id),
    );
  });
});

describe("projekt dokumentów 1.4 — S19", () => {
  it("regulamin nie zawiera zdań sprzecznych z ofertą i kodem", () => {
    const regulamin = calosc(REGULAMIN_PROJEKT);
    for (const zdanie of [
      "kwotą wskazaną",
      "wskazując kwotę",
      "nie mniejszą niż kwota minimalna",
      "miesięcznym albo rocznym",
      "przenosi pracę",
      "o.o.**.",
      "o.o..",
    ]) {
      expect(regulamin, zdanie).not.toContain(zdanie);
    }
  });

  it("regulamin mówi o zakresie pracy, a nie o kredytach", () => {
    expect(calosc(REGULAMIN_PROJEKT)).not.toMatch(/kredyt/i);
    expect(sekcja(REGULAMIN_PROJEKT, "plany")).toContain("jedną z kwot podanych w Nexus Home (obecnie 20, 50, 100, 150 albo 200 zł)");
  });

  it("konto próbne: praca nie przechodzi, termin 2 dni, jedno znaczenie przydziału", () => {
    expect(sekcja(REGULAMIN_PROJEKT, "uslugi")).toContain("nie przenosi pracy z Konta próbnego");
    const polityka = calosc(POLITYKA_PRYWATNOSCI_PROJEKT);
    expect(polityka).not.toContain("mniejszy przydział");
    expect(polityka).not.toContain("za co kredyty zeszły");
  });
});

describe("projekt dokumentów 1.4 — Z38", () => {
  const polityka = calosc(POLITYKA_PRYWATNOSCI_PROJEKT);

  it("wymienia kategorie, których wersja obowiązująca nie miała", () => {
    // Kryterium Z38 planu napraw: każda z fraz co najmniej raz.
    for (const fraza of ["wizerun", "SMS", "ekran", "rozszerzeni", "zaprasza", "OpenAlex", "dziennik"]) {
      expect(polityka.toLowerCase(), fraza).toContain(fraza.toLowerCase());
    }
    for (const kategoria of [
      "| Wizerunek na zdjęciach i nagraniach |",
      "| Praca z dodatkiem do przeglądarki |",
      "| Treść wiadomości SMS (tylko aplikacja na Androida) |",
      "| Zawartość ekranu telefonu (tylko aplikacja na Androida) |",
      "| Zaproszenia do grupy |",
      "| Dziennik dostępu serwera WWW |",
    ]) {
      expect(sekcja(POLITYKA_PRYWATNOSCI_PROJEKT, "kategorie"), kategoria).toContain(kategoria);
    }
  });

  it("okres dziennika dostępu to roll_keep_for bramy: 720h, czyli 30 dni", () => {
    expect(sekcja(POLITYKA_PRYWATNOSCI_PROJEKT, "okresy")).toContain("| Dziennik dostępu serwera WWW | 30 dni;");
  });

  it("nazywa serwisy wyszukiwania i nie opisuje narzędzia, którego nie ma", () => {
    const odbiorcy = sekcja(POLITYKA_PRYWATNOSCI_PROJEKT, "odbiorcy");
    for (const serwis of ["DuckDuckGo", "Semantic Scholar", "OpenAlex", "Crossref", "arXiv"]) {
      expect(odbiorcy, serwis).toContain(serwis);
    }
    expect(polityka).not.toContain("find_faces");
    expect(polityka).not.toContain("znajdź twarze");
  });

  it("do zawarcia umów powierzenia nie twierdzi, że instrument transferu wskazuje umowa", () => {
    expect(sekcja(POLITYKA_PRYWATNOSCI_PROJEKT, "poza-eog")).not.toContain("wskazanego w umowie zawartej");
  });
});

describe("projekt dokumentów 1.4 — Z37", () => {
  it("regulamin wymaga akceptacji przy rejestracji i w kasie", () => {
    expect(sekcja(REGULAMIN_PROJEKT, "konto")).toContain("Rejestracja wymaga akceptacji regulaminu.");
    expect(sekcja(REGULAMIN_PROJEKT, "plany")).toContain("Przed zapłatą Użytkownik akceptuje w kasie płatności regulamin");
  });

  it("regulamin nie obiecuje okresu rocznego", () => {
    expect(calosc(REGULAMIN_PROJEKT)).not.toContain("miesięcznym albo rocznym");
    expect(sekcja(REGULAMIN_PROJEKT, "koncowe")).toContain(`wersja ${WERSJA_PROJEKTU}.`);
  });

  it("polityka opisuje zapis akceptacji: dane, podstawę i okres", () => {
    expect(sekcja(POLITYKA_PRYWATNOSCI_PROJEKT, "kategorie")).toContain("| Akceptacja regulaminu |");
    expect(sekcja(POLITYKA_PRYWATNOSCI_PROJEKT, "podstawy")).toContain("Wykazanie, na jakich warunkach zawarto umowę");
    expect(sekcja(POLITYKA_PRYWATNOSCI_PROJEKT, "okresy")).toContain("| Zapis akceptacji regulaminu |");
  });
});
