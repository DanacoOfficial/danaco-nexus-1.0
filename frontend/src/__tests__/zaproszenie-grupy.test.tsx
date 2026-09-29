// Odsyłacz zaproszenia do Grupy od wejścia do okna modułu: przekierowanie i logowanie.
//
// Odsyłacz prowadził do `/portal/grupa`, której portal nie miał (404), więc zaproszenia
// nie dało się przyjąć. Teraz prowadzi do `/m/platnosci#zaproszenie=…` (token we fragmencie —
// przeglądarka nie wysyła go serwerowi), a wydane wcześniej odsyłacze przechodzą tam same.
// Niezalogowany loguje się w miejscu albo przez `/zaloguj?next=` i w obu przypadkach wraca pod
// ten sam adres z tokenem, który czyta sekcja Grupa.

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { api, ApiError } from "../api";
import type { Route } from "../shell/route";

// Okno aplikacji zastępuje sonda: test sprawdza, dokąd prowadzi adres, a nie całą powłokę.
vi.mock("../shell/Workspace", () => ({
  Workspace: ({ route }: { route: Route }) => (
    <p data-testid="okno">
      {route.view === "module" ? route.moduleId : route.view} {window.location.pathname}
      {window.location.search}
      {window.location.hash}
    </p>
  ),
}));

const ADRES = "/m/platnosci#zaproszenie=abc";
const adres = () => window.location.pathname + window.location.search + window.location.hash;
const poprzednieMatchMedia = window.matchMedia;

beforeEach(() => {
  // Ograniczony ruch: przejście po zalogowaniu kończy się od razu, bez czekania na ujęcie.
  window.matchMedia = ((zapytanie: string) =>
    ({
      matches: zapytanie.includes("prefers-reduced-motion"),
      media: zapytanie,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }) as unknown as MediaQueryList) as typeof window.matchMedia;
  // Preferencje konta i inne zapytania poza atrapami `api` dostają 404 — aplikacja je pomija.
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify({ detail: "Nie znaleziono." }), { status: 404 })),
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.matchMedia = poprzednieMatchMedia;
  window.history.replaceState(null, "", "/");
});

/** Czeka, aż okno stanie na module Płatności pod adresem z tokenem. */
async function oknoModulu(): Promise<void> {
  await waitFor(() => expect(screen.getByTestId("okno").textContent).toBe(`platnosci ${ADRES}`));
}

function zalogujSie(): void {
  fireEvent.change(screen.getByLabelText("Login albo adres e-mail"), { target: { value: "ola@example.com" } });
  fireEvent.change(screen.getByLabelText("Hasło"), { target: { value: "Haslo-Testera-2026!" } });
  fireEvent.click(screen.getByRole("button", { name: "Zaloguj się" }));
}

describe("odsyłacz zaproszenia do Grupy", () => {
  it("stary odsyłacz z portalu przechodzi do modułu Płatności z tym samym tokenem", async () => {
    window.history.replaceState(null, "", "/portal/grupa?zaproszenie=abc");
    vi.spyOn(api, "me").mockResolvedValue({ username: "ola@example.com" });

    render(<App />);

    expect(adres()).toBe(ADRES);
    await oknoModulu();
  });

  it("niezalogowany loguje się w miejscu i zostaje pod adresem z tokenem", async () => {
    window.history.replaceState(null, "", ADRES);
    vi.spyOn(api, "me")
      .mockRejectedValueOnce(new ApiError(401, "Wymagane logowanie."))
      .mockResolvedValue({ username: "ola@example.com" });
    const logowanie = vi.spyOn(api, "login").mockResolvedValue({ username: "ola@example.com" });

    render(<App />);
    await screen.findByLabelText("Hasło");
    expect(adres()).toBe(ADRES);
    zalogujSie();

    await waitFor(() => expect(logowanie).toHaveBeenCalledWith("ola@example.com", "Haslo-Testera-2026!"));
    await oknoModulu();
  });

  it("logowanie przez /zaloguj?next= wraca pod odsyłacz z tokenem", async () => {
    window.history.replaceState(null, "", `/zaloguj?next=${encodeURIComponent(ADRES)}`);
    vi.spyOn(api, "me")
      .mockRejectedValueOnce(new ApiError(401, "Wymagane logowanie."))
      .mockResolvedValue({ username: "ola@example.com" });
    vi.spyOn(api, "login").mockResolvedValue({ username: "ola@example.com" });

    render(<App />);
    await screen.findByLabelText("Hasło");
    zalogujSie();

    await oknoModulu();
    expect(adres()).toBe(ADRES);
  });
});
