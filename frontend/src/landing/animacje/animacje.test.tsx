// Oprawa ruchowa strony produktu (plan 5.1–5.3): każdy wariant hasła ma własną scenę, każda
// sekcja z rejestru ma medium, a filmy sekcji nie pobierają pliku przed odtworzeniem.

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { HeroRuch } from "./HeroRuch";
import { MEDIA_SEKCJI, MediumSekcji } from "./media-sekcji";
import { ZnakZHaslem } from "./ZnakZHaslem";

afterEach(cleanup);

describe("oprawa ruchowa strony produktu", () => {
  it("każdy z trzech wariantów hasła rysuje własną scenę", () => {
    const sceny = [0, 1, 2].map((wariant) => {
      const { container } = render(<HeroRuch wariant={wariant} wstrzymany={false} />);
      const svg = container.querySelector("svg.hero-ruch")!;
      expect(svg.getAttribute("data-wariant")).toBe(String(wariant));
      expect(svg.getAttribute("aria-hidden")).toBe("true");
      const klasa = svg.querySelector("g")!.getAttribute("class");
      cleanup();
      return klasa;
    });
    expect(new Set(sceny).size).toBe(3);
  });

  it("każda sekcja z rejestru ma blok medium", () => {
    for (const klucz of Object.keys(MEDIA_SEKCJI)) {
      const { container } = render(<MediumSekcji klucz={klucz} />);
      expect(container.querySelector(`[data-medium="${klucz}"]`)).not.toBeNull();
      cleanup();
    }
  });

  it("filmy sekcji nie pobierają wideo przed odtworzeniem", () => {
    const { container } = render(<MediumSekcji klucz="wszystko" />);
    for (const film of container.querySelectorAll("video")) {
      expect(film.getAttribute("preload")).toBe("none");
      expect(film.muted).toBe(true);
    }
  });

  it("znak z hasłem jest ozdobą: wordmark ukryty przed czytnikiem ekranu", () => {
    const { container } = render(<ZnakZHaslem />);
    expect(container.querySelector(".znak-haslo")!.getAttribute("aria-hidden")).toBe("true");
  });
});
