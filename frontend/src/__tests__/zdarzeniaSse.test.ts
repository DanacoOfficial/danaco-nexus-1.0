import { describe, expect, it } from "vitest";
import { EVENT_TYPES, FINAL_EVENTS } from "../api";
import schematSurowy from "../../../narzedzia/zdarzenia-sse/zdarzenia-sse.json?raw";

interface Schemat {
  zdarzenia: { typ: string; koncowe?: boolean }[];
}

const schemat = JSON.parse(schematSurowy) as Schemat;

describe("zdarzenia SSE ze schematu", () => {
  it("wszystkie typy schematu są obsługiwane przez klienta", () => {
    expect([...EVENT_TYPES]).toEqual(schemat.zdarzenia.map((zdarzenie) => zdarzenie.typ));
  });

  it("strumień kończą zdarzenia oznaczone w schemacie jako końcowe", () => {
    const koncowe = schemat.zdarzenia.filter((zdarzenie) => zdarzenie.koncowe).map((zdarzenie) => zdarzenie.typ);
    expect([...FINAL_EVENTS].sort()).toEqual([...koncowe].sort());
  });

  it("zawiera zdarzenia dopisków i zaznaczenia", () => {
    expect(EVENT_TYPES).toEqual(expect.arrayContaining(["dopisek", "dopisek.odebrany", "zaznaczenie"]));
  });
});
