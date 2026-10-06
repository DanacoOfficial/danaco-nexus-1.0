// Karta 4.15 (strona produktu): podpisy pokazu instalacji, katalog narzędzi bez identyfikatorów,
// kalkulator grupy bez akapitu w liście opisów, cele dotykowe stopki i kropek karuzeli.

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DZIEDZINY } from "../dane/narzedzia";
import type { PlanInfo } from "../platnosci/api";
import { KalkulatorGrupy } from "./PlanyCennika";
import { PokazInstalacji } from "./PokazInstalacji";
import { Stopka } from "./Landing";


afterEach(cleanup);

describe("pokaz instalacji", () => {
  it("atrapa przeglądarki ma przycisk „Zainstaluj”, a podpis etapu – „Kliknięcie”", () => {
    const { container } = render(<PokazInstalacji />);
    expect(container.textContent).not.toContain("POBIERAM");
    expect(container.querySelector(".pokaz__monit-zainstaluj")?.textContent).toBe("Zainstaluj");
    expect(screen.getByText("Kliknięcie „Pobierz Nexus”")).toBeTruthy();
    expect(container.textContent).not.toContain("Klik „");
  });
});

describe("katalog narzędzi na stronie produktu", () => {
  it("opisy i przykłady nie zawierają identyfikatorów ani nazw środowisk", () => {
    for (const dziedzina of DZIEDZINY) {
      for (const narzedzie of dziedzina.narzedzia) {
        const tekst = `${narzedzie.opis} ${narzedzie.przyklad}`;
        expect(tekst, narzedzie.id).not.toMatch(/\b[a-z]+_[a-z_]+\b/);
        expect(tekst, narzedzie.id).not.toContain("(dzwiek)");
      }
    }
  });
});

describe("kalkulator grupy", () => {
  it("akapit „średnio na osobę” stoi poza listą opisów", () => {
    const plan = {
      nazwa: "Grupa",
      cena_miesiac_gr: 24900,
      cena_miejsca_miesiac_gr: 4900,
      miejsca_min: 2,
      oplata_za_miejsce: true,
    } as unknown as PlanInfo;
    const { container } = render(<KalkulatorGrupy plan={plan} waluta="PLN" adres="/x" doKupienia={false} widoczne />);
    expect(container.querySelectorAll("dl p")).toHaveLength(0);
    expect(container.textContent).toContain("na osobę");
  });
});

describe("cele dotykowe", () => {
  it("odsyłacze stopki mają min-h-11 przy wskaźniku dotykowym", () => {
    const { container } = render(<Stopka />);
    const odsylacze = [...container.querySelectorAll("a.stopka-odsylacz")];
    expect(odsylacze.length).toBeGreaterThan(5);
    for (const a of odsylacze) expect(a.className).toContain("pointer-coarse:min-h-11");
  });
});
