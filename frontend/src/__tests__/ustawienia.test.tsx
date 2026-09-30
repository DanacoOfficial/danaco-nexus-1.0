// Ustawienia konta: preferencje mają działać, a nie tylko się wyświetlać.

import { afterEach, describe, expect, it, beforeEach, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DOMYSLNE, preferencje, zapiszPreferencje } from "../preferencje";
import { apiRequest } from "../api";
import { CoNowego, module as modulUstawien } from "../modules/ustawienia";

vi.mock("../api", () => ({
  apiRequest: vi.fn(async (_metoda: string, _adres: string, cialo?: unknown) => cialo ?? {}),
  api: {
    voiceConfig: vi.fn(async () => {
      throw new Error("brak konfiguracji głosu w teście");
    }),
  },
  speakText: vi.fn(),
}));

describe("preferencje konta", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("bez zapisanych danych zwraca komplet wartości domyślnych", () => {
    expect(preferencje()).toMatchObject(DOMYSLNE);
  });

  it("zapis działa od razu lokalnie, zanim odpowie serwer", async () => {
    const obietnica = zapiszPreferencje({ wysylka: "ctrl-enter" });
    // Kopia lokalna jest ustawiona synchronicznie — przełącznik ma zadziałać pod palcem.
    expect(preferencje().wysylka).toBe("ctrl-enter");
    await obietnica;
    expect(preferencje().wysylka).toBe("ctrl-enter");
  });

  it("uzupełnia braki wartościami domyślnymi zamiast zwracać undefined", async () => {
    await zapiszPreferencje({ motyw: "light" });
    const dane = preferencje();
    expect(dane.motyw).toBe("light");
    expect(dane.modul_startowy).toBe(DOMYSLNE.modul_startowy);
  });
});

describe("co nowego", () => {
  afterEach(cleanup);

  it("pokazuje zmiany wydania i chowa nadmiar pod przyciskiem", async () => {
    const pozycje = Array.from({ length: 6 }, (_, i) => ({
      tytul: `Zmiana ${i + 1}`,
      tresc: `Opis zmiany ${i + 1}.`,
      rodzaj: "Zmieniono",
    }));
    vi.mocked(apiRequest).mockImplementation(async (_metoda: string, adres: string) =>
      adres === "/api/nowosci" ? { pozycje, wszystkich: 6, wydanie: "2026-09-21" } : {},
    );

    render(<CoNowego />);

    expect(await screen.findByText("Zmiana 1")).toBeTruthy();
    expect(screen.queryByText("Zmiana 5")).toBeNull();
    fireEvent.click(screen.getByText(/Pokaż pozostałe \(2\)/));
    expect(screen.getByText("Zmiana 6")).toBeTruthy();
  });

  it("bez zmian w dzienniku nie pokazuje pustej sekcji", async () => {
    vi.mocked(apiRequest).mockResolvedValue({ pozycje: [], wszystkich: 0, wydanie: "" });

    const { container } = render(<CoNowego />);
    await waitFor(() => expect(container.textContent).not.toContain("Co nowego"));
  });
});

describe("konto i sesje logowania", () => {
  afterEach(cleanup);

  const PROFIL = {
    email: "ala@example.pl",
    name: "Ala",
    company: "",
    gosc: false,
    wlasne_konto: true,
    adres_potwierdzony: true,
  };

  function odpowiedzi(sesje: unknown[]) {
    vi.mocked(apiRequest).mockImplementation(async (metoda: string, adres: string, cialo?: unknown) => {
      if (adres === "/api/konto/sesje") return sesje;
      if (adres === "/api/konto" && metoda === "GET") return PROFIL;
      if (adres === "/api/konto" && metoda === "PATCH") return { ...PROFIL, ...(cialo as object) };
      if (adres === "/api/nowosci") return { pozycje: [], wszystkich: 0, wydanie: "" };
      return {};
    });
  }

  it("sesje pokazują nazwę urządzenia, nie surowy User-Agent", async () => {
    odpowiedzi([
      {
        biezaca: true,
        utworzona: "2026-09-29T10:00:00Z",
        ostatnio: "2026-09-29T10:05:00Z",
        wygasa: "2026-10-29T10:00:00Z",
        adres_ip: "203.0.113.5",
        przegladarka: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36 Edg/140.0",
      },
    ]);
    const Strona = modulUstawien.Page;
    const { container } = render(<Strona openModule={() => undefined} openConversation={() => undefined} openChat={() => undefined} />);
    expect(await screen.findByText("Windows – Edge")).toBeTruthy();
    expect(container.textContent).not.toContain("Mozilla/5.0");
    expect(container.textContent).not.toContain("AppleWebKit");
  });

  it("komunikat „Zapisane.” trafia do obszaru role=status", async () => {
    odpowiedzi([]);
    const Strona = modulUstawien.Page;
    render(<Strona openModule={() => undefined} openConversation={() => undefined} openChat={() => undefined} />);
    fireEvent.click(await screen.findByRole("button", { name: "Zapisz profil" }));
    await waitFor(() =>
      expect(screen.getAllByRole("status").some((el) => el.textContent === "Zapisane.")).toBe(true),
    );
  });
});
