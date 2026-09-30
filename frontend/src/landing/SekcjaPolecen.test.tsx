import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SekcjaPolecen } from "./SekcjaPolecen";

beforeEach(() => {
  window.matchMedia = ((zapytanie: string) => ({
    matches: false,
    media: zapytanie,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

afterEach(cleanup);

describe("sekcja przykładów poleceń", () => {
  it("zaczyna od pierwszego tematu i pokazuje jego trzy polecenia", () => {
    render(<SekcjaPolecen />);
    expect(screen.getByRole("button", { name: /Zdjęcia/ }).getAttribute("aria-pressed")).toBe("true");
    const lista = screen.getByRole("list", { name: "Polecenia: Zdjęcia" });
    expect(lista.querySelectorAll("button")).toHaveLength(3);
  });

  it("po wyborze tematu pokazuje jego polecenia", () => {
    render(<SekcjaPolecen />);
    fireEvent.click(screen.getByRole("button", { name: /Grafika i druk/ }));
    expect(screen.getByRole("button", { name: /Grafika i druk/ }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("„Zaprojektuj logo i wizytówkę”")).toBeTruthy();
  });

  it("pokaz da się wstrzymać i wznowić (WCAG 2.2.2)", () => {
    render(<SekcjaPolecen />);
    fireEvent.click(screen.getByRole("button", { name: "Wstrzymaj pokaz przykładów" }));
    expect(screen.getByRole("button", { name: "Wznów pokaz przykładów" })).toBeTruthy();
  });

  it("podpowiedź obiecuje to samo co aplikacja: narzędzia, praca i gotowy wynik, bez „sam”", () => {
    const { container } = render(<SekcjaPolecen />);
    const podpowiedz = container.querySelector(".polecenia-podpowiedz")?.textContent ?? "";
    expect(podpowiedz).toBe("Jedno zdanie wystarczy – Nexus dobierze narzędzia, wykona pracę i odda gotowy wynik.");
    expect(podpowiedz).not.toMatch(/\bsam(a|o|i|e)?\b/i);
  });
});
