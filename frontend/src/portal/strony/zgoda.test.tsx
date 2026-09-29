// Akceptacja regulaminu w formularzu rejestracji: pole pojawia się tylko przy włączonym wymogu,
// bez zaznaczenia formularz nie wysyła rejestracji, a zaznaczenie idzie do serwera.

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Konto } from "./Konto";
import { DostawcaNawigacji } from "../ui";
import type { ZgodaRegulaminu } from "../api";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.head.querySelectorAll("[data-portal-seo]").forEach((element) => element.remove());
});

const ZGODA: ZgodaRegulaminu = {
  wymagana: true,
  wersja: "1.3",
  data: "28 września 2026",
  tresc: "Akceptuję regulamin Danaco Nexus (wersja 1.3 z 28 września 2026).",
};

function podstawFetch() {
  const wywolania: { adres: string; dane: Record<string, unknown> | undefined }[] = [];
  vi.stubGlobal("fetch", async (adres: string, init: RequestInit = {}) => {
    wywolania.push({ adres, dane: init.body ? JSON.parse(String(init.body)) : undefined });
    return new Response(JSON.stringify({ id: "1", email: "nowy@example.com" }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  });
  return wywolania;
}

function pokazRejestracje(zgodaRegulaminu: ZgodaRegulaminu | null) {
  render(
    <DostawcaNawigacji nawiguj={() => {}}>
      <Konto
        konto={null}
        odswiez={() => {}}
        rejestracjaOtwarta
        pocztaDziala
        zgodaRegulaminu={zgodaRegulaminu}
        token=""
      />
    </DostawcaNawigacji>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Załóż konto" }));
  fireEvent.change(screen.getByLabelText(/Adres e-mail/), { target: { value: "nowy@example.com" } });
  fireEvent.change(screen.getByLabelText(/Hasło/), { target: { value: "dlugie-haslo-klienta" } });
}

describe("akceptacja regulaminu przy rejestracji", () => {
  it("bez włączonego wymogu formularz nie ma pola i wysyła rejestrację jak dotąd", async () => {
    const wywolania = podstawFetch();
    pokazRejestracje({ ...ZGODA, wymagana: false });
    expect(screen.queryByRole("checkbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Załóż konto" }));
    await waitFor(() => expect(wywolania.length).toBe(1));
    expect(wywolania[0].dane).not.toHaveProperty("akceptacja_regulaminu");
  });

  it("z wymogiem nie wysyła rejestracji bez zaznaczenia i mówi, co zrobić", async () => {
    const wywolania = podstawFetch();
    pokazRejestracje(ZGODA);
    const pole = screen.getByRole("checkbox", { name: ZGODA.tresc });
    expect((pole as HTMLInputElement).checked).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Załóż konto" }));
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      expect.stringContaining("Zaznacz akceptację regulaminu"),
    );
    expect(wywolania).toEqual([]);
  });

  it("po zaznaczeniu wysyła akceptację i odsyła do obu dokumentów w nowej karcie", async () => {
    const wywolania = podstawFetch();
    pokazRejestracje(ZGODA);
    const regulamin = screen.getByRole("link", { name: "regulamin" });
    const polityka = screen.getByRole("link", { name: "polityka prywatności" });
    expect(regulamin.getAttribute("href")).toBe("/portal/regulamin");
    expect(polityka.getAttribute("href")).toBe("/portal/prywatnosc");
    expect(regulamin.getAttribute("target")).toBe("_blank");
    fireEvent.click(screen.getByRole("checkbox", { name: ZGODA.tresc }));
    fireEvent.click(screen.getByRole("button", { name: "Załóż konto" }));
    await waitFor(() => expect(wywolania.length).toBe(1));
    expect(wywolania[0].adres).toBe("/api/portal/konto/rejestracja");
    expect(wywolania[0].dane).toMatchObject({ email: "nowy@example.com", akceptacja_regulaminu: true });
  });
});
