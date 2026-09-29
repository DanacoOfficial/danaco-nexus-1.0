import { describe, expect, it } from "vitest";

import { KARTY } from "./tresc";
import { nazwyNarzedzi } from "./sekcje";

describe("narzędzia w kartach strony produktu", () => {
  it("pokazuje polskie nazwy zamiast identyfikatorów rejestru", () => {
    for (const karta of KARTY) {
      expect(nazwyNarzedzi(karta.narzedzia), karta.naglowek).not.toMatch(/\b[a-z]+_[a-z_]+\b/);
    }
  });

  it("zostawia opis spoza rejestru, zaczynając go wielką literą", () => {
    expect(nazwyNarzedzi("Tryb rozmowy głosowej · czytanie odpowiedzi na głos")).toBe(
      "Tryb rozmowy głosowej · Czytanie odpowiedzi na głos",
    );
  });
});
