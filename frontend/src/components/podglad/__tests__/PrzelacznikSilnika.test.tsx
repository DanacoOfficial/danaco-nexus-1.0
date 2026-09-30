import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EdytorPliku } from "../EdytorPliku";
import { PodgladPliku } from "../PodgladPliku";
import { odczytajSilnik } from "../silnikKodu";

vi.mock("../KodMonaco", () => ({ default: () => <div data-testid="monaco" data-silnik="monaco" /> }));

const brakMedia = { matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} };
beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("matchMedia", () => brakMedia);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const tresc = new TextEncoder().encode("linia").buffer as ArrayBuffer;

describe("przełącznik silnika w podglądzie i w edytorze", () => {
  it("podgląd: przełączenie na rozbudowany ładuje Monaco i zapamiętuje wybór po ponownym otwarciu", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("linia")));
    const zrodlo = { rodzaj: "plikiRozmow" as const, kontekst: "f1" };
    const { unmount } = render(<PodgladPliku zrodlo={zrodlo} sciezka="f1" nazwa="a.txt" mime="text/plain" />);
    await waitFor(() => expect(document.querySelector("[data-silnik=codemirror]")).not.toBeNull());
    fireEvent.click(screen.getByRole("combobox", { name: "Silnik edytora kodu" }));
    fireEvent.click(screen.getByRole("option", { name: "Rozbudowany" }));
    expect(await screen.findByTestId("monaco")).toBeTruthy();
    expect(localStorage.getItem("nexus-silnik-kodu")).toBe("monaco");
    unmount();
    render(<PodgladPliku zrodlo={zrodlo} sciezka="f1" nazwa="a.txt" mime="text/plain" />);
    expect(await screen.findByTestId("monaco")).toBeTruthy();
  });

  it("edytor: pasek narzędzi ma ten sam przełącznik i zapisuje ten sam klucz", async () => {
    render(
      <EdytorPliku
        zrodlo={{ rodzaj: "projektKodu", kontekst: "p" }}
        sciezka="a.txt"
        nazwa="a.txt"
        jezyk="tekst"
        rodzaj="tekst"
        dane={tresc}
        opcje={{ silnik: "codemirror", zawijanie: true }}
      />,
    );
    const lista = await screen.findByRole("combobox", { name: "Silnik edytora kodu" });
    expect(lista.textContent).toContain("Lekki");
    fireEvent.click(lista);
    fireEvent.click(screen.getByRole("option", { name: "Rozbudowany" }));
    expect(odczytajSilnik()).toBe("monaco");
  });
});
