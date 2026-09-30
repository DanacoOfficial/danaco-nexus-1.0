// Wyrenderowane dokumenty prawne (/portal/regulamin, /portal/prywatnosc, /portal/cookies) nie
// zdradzają nazwy dostawcy silnika ani nazwy modelu, nie mają pauz „—” i nie kończą się „o.o..”.
// Decyzja właściciela 1 (runda 3): tekst dla klienta mówi „silnik”, dostawcę podaje na żądanie.

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Cookies } from "./strony/Cookies";
import { Prywatnosc } from "./strony/Prywatnosc";
import { Regulamin } from "./strony/Regulamin";
import { DostawcaNawigacji } from "./ui";

afterEach(() => {
  cleanup();
  document.head.querySelectorAll("[data-portal-seo]").forEach((element) => element.remove());
});

// Nazwy złożone z kawałków, żeby sam plik testu nie wymieniał dostawcy (backend/tests/test_tozsamosc.py).
const ZAKAZANE = new RegExp(`${"anthro"}pic|${"cla"}ude|model językow`, "i");

const STRONY = [
  { sciezka: "/portal/regulamin", Strona: Regulamin },
  { sciezka: "/portal/prywatnosc", Strona: Prywatnosc },
  { sciezka: "/portal/cookies", Strona: Cookies },
];

describe("wyrenderowane dokumenty prawne", () => {
  for (const { sciezka, Strona } of STRONY) {
    it(`${sciezka}: bez nazwy dostawcy, „model językowy”, pauzy „—” i podwójnej kropki po „o.o.”`, () => {
      const { container } = render(
        <DostawcaNawigacji nawiguj={() => {}}>
          <Strona />
        </DostawcaNawigacji>,
      );
      const tekst = container.textContent ?? "";
      expect(tekst.length).toBeGreaterThan(500);
      expect(tekst).not.toMatch(ZAKAZANE);
      expect(tekst).not.toContain("—");
      expect(tekst).not.toContain("o.o..");
    });
  }

  it("polityka prywatności opisuje silnik, a nie model, i podaje kontakt po nazwę dostawcy", () => {
    const { container } = render(
      <DostawcaNawigacji nawiguj={() => {}}>
        <Prywatnosc />
      </DostawcaNawigacji>,
    );
    const tekst = container.textContent ?? "";
    expect(tekst).toContain("5. Co trafia do silnika");
    expect(tekst).toContain("z siedzibą w Stanach Zjednoczonych");
    expect(tekst).toContain("nazwę dostawcy podajemy na żądanie");
  });
});
