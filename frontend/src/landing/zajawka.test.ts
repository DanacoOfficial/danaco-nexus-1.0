import { describe, expect, it } from "vitest";
import { zajawka } from "./sekcje";

describe("zajawka odpowiedzi w pytaniach", () => {
  it("bierze pierwsze zdanie, gdy jest dość długie", () => {
    expect(zajawka("W Twojej przestrzeni w chmurze Nexusa, pod Twoim kontem. Drugie zdanie.")).toBe(
      "W Twojej przestrzeni w chmurze Nexusa, pod Twoim kontem.",
    );
  });

  it("do bardzo krótkiego zdania dokłada następne", () => {
    expect(zajawka("Tak. Nexus otwiera się we własnym oknie. Reszta.")).toBe("Tak. Nexus otwiera się we własnym oknie.");
  });

  it("kropka w adresie nie kończy zdania", () => {
    expect(zajawka("Od jednego zadania. Wejdź na danaco-nexus.pl/wyprobuj i wgraj skan. Potem dalej.")).toBe(
      "Od jednego zadania. Wejdź na danaco-nexus.pl/wyprobuj i wgraj skan.",
    );
  });
});
