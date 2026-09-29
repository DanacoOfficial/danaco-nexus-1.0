import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { domyslnySilnik, odczytajSilnik, zapamietajSilnik } from "../silnikKodu";

// Monaco nie działa w jsdom – atrapa modułu; CodeMirror 6 jest uruchamiany naprawdę.
vi.mock("../KodMonaco", () => ({ default: () => <div data-testid="monaco" /> }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});
beforeEach(() => localStorage.clear());

describe("wybór silnika", () => {
  it("komputer dostaje Monaco, telefon CodeMirror", () => {
    vi.stubGlobal("matchMedia", (zapytanie: string) => ({ matches: zapytanie.includes("pointer: fine") }));
    expect(domyslnySilnik()).toBe("monaco");
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    expect(domyslnySilnik()).toBe("codemirror");
  });

  it("wybór zapamiętuje się w localStorage", () => {
    zapamietajSilnik("codemirror");
    expect(localStorage.getItem("nexus-silnik-kodu")).toBe("codemirror");
    expect(odczytajSilnik()).toBe("codemirror");
    zapamietajSilnik("monaco");
    expect(odczytajSilnik()).toBe("monaco");
  });

  it("niedostępna pamięć przeglądarki nie psuje wyboru", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("zablokowana");
      },
      setItem: () => {
        throw new Error("zablokowana");
      },
    });
    expect(() => zapamietajSilnik("monaco")).not.toThrow();
    expect(["monaco", "codemirror"]).toContain(odczytajSilnik());
  });
});

describe("WidokKodu", () => {
  it("CodeMirror: pokazuje treść, numerację wierszy i tylko odczyt", async () => {
    const { WidokKodu } = await import("../WidokKodu");
    const naZmiane = vi.fn();
    render(
      <WidokKodu wartosc={"print(1)\nprint(2)"} jezyk="python" tylkoOdczyt zawijanie={false} etykieta="a.py" silnik="codemirror" naZmiane={naZmiane} />,
    );
    await waitFor(() => expect(document.querySelector(".cm-content")).not.toBeNull());
    expect(document.querySelector(".cm-content")?.textContent).toContain("print(2)");
    expect(document.querySelector(".cm-lineNumbers")).not.toBeNull();
    expect(screen.getByLabelText("a.py")).toBeTruthy();
    expect(document.querySelector("[data-silnik=codemirror]")).not.toBeNull();
  });

  it("CodeMirror: podmiana treści z zewnątrz aktualizuje dokument", async () => {
    const { WidokKodu } = await import("../WidokKodu");
    const { rerender } = render(
      <WidokKodu wartosc="jeden" jezyk="tekst" tylkoOdczyt={false} zawijanie silnik="codemirror" etykieta="a.txt" />,
    );
    await waitFor(() => expect(document.querySelector(".cm-content")?.textContent).toBe("jeden"));
    rerender(<WidokKodu wartosc="dwa" jezyk="tekst" tylkoOdczyt={false} zawijanie silnik="codemirror" etykieta="a.txt" />);
    await waitFor(() => expect(document.querySelector(".cm-content")?.textContent).toBe("dwa"));
  });

  it("wybiera Monaco na żądanie", async () => {
    const { WidokKodu } = await import("../WidokKodu");
    render(<WidokKodu wartosc="x" jezyk="tekst" tylkoOdczyt zawijanie silnik="monaco" etykieta="a.txt" />);
    expect(await screen.findByTestId("monaco")).toBeTruthy();
  });

  it("przełącznik silnika zgłasza wybór", async () => {
    const { PrzelacznikSilnika } = await import("../WidokKodu");
    const zmien = vi.fn();
    render(<PrzelacznikSilnika silnik="monaco" naZmiane={zmien} />);
    fireEvent.change(screen.getByLabelText("Silnik edytora kodu"), { target: { value: "codemirror" } });
    expect(zmien).toHaveBeenCalledWith("codemirror");
  });
});
