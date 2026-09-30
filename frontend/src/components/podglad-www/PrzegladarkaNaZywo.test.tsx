import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KanalNaZywo, type GniazdoSieciowe } from "./kanalNaZywo";
import { DostawcaPaneli } from "../../shell/panele/kontekstPaneli";
import { PrzegladarkaNaZywo } from "./PrzegladarkaNaZywo";

class AtrapaGniazda implements GniazdoSieciowe {
  static wszystkie: AtrapaGniazda[] = [];
  readyState = 0;
  onopen: GniazdoSieciowe["onopen"] = null;
  onmessage: GniazdoSieciowe["onmessage"] = null;
  onclose: GniazdoSieciowe["onclose"] = null;
  onerror: GniazdoSieciowe["onerror"] = null;
  wyslane: Record<string, unknown>[] = [];
  constructor(readonly adres: string) {
    AtrapaGniazda.wszystkie.push(this);
  }
  send(dane: string) {
    this.wyslane.push(JSON.parse(dane));
  }
  close() {
    this.readyState = 3;
  }
  otworz() {
    this.readyState = 1;
    this.onopen?.({});
  }
  odbierz(wiadomosc: Record<string, unknown>) {
    this.onmessage?.({ data: JSON.stringify(wiadomosc) });
  }
  zamknij(kod: number) {
    this.readyState = 3;
    this.onclose?.({ code: kod });
  }
  typy(typ: string) {
    return this.wyslane.filter((w) => w.typ === typ);
  }
}

const gniazdo = () => AtrapaGniazda.wszystkie[AtrapaGniazda.wszystkie.length - 1];
const rysowania = vi.fn();
const teraz = { ms: 1_000_000 };

class AtrapaObrazu {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  naturalWidth = 720;
  naturalHeight = 450;
  set src(_: string) {
    queueMicrotask(() => this.onload?.());
  }
}

function nowyKanal() {
  return new KanalNaZywo({
    adres: "ws://test/ws",
    fabryka: (a) => new AtrapaGniazda(a),
    zegar: () => teraz.ms,
    opoznieniaPonowien: [50],
  });
}

async function polacz(stan: Record<string, unknown> = {}) {
  const kanal = nowyKanal();
  render(<PrzegladarkaNaZywo kanal={kanal} />);
  await act(async () => {
    gniazdo().otworz();
    gniazdo().odbierz({ typ: "stan", aktywna: true, sterowanie: "agent", adres: "https://przyklad.pl/", tytul: "Przykład", wskazywanie: false, ...stan });
  });
  return kanal;
}

async function klatka(t = teraz.ms) {
  await act(async () => {
    gniazdo().odbierz({ typ: "klatka", seq: 3, w: 1440, h: 900, t, s: t, dane: "QUJD" });
    await Promise.resolve();
  });
}

beforeEach(() => {
  AtrapaGniazda.wszystkie = [];
  rysowania.mockClear();
  vi.stubGlobal("Image", AtrapaObrazu);
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({ drawImage: rysowania })) as never;
  // prostokąt canvasu: 720 × 450 przy lewym górnym rogu (100, 50)
  HTMLCanvasElement.prototype.getBoundingClientRect = () => ({ left: 100, top: 50, width: 720, height: 450, right: 820, bottom: 500, x: 100, y: 50, toJSON: () => ({}) });
  HTMLCanvasElement.prototype.setPointerCapture = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("PrzegladarkaNaZywo", () => {
  it("pokazuje łączenie, a po połączeniu rysuje klatkę na canvasie z opisem", async () => {
    const kanal = nowyKanal();
    render(<PrzegladarkaNaZywo kanal={kanal} />);
    expect(screen.getByRole("status").textContent).toContain("Łączenie");
    await act(async () => {
      gniazdo().otworz();
      gniazdo().odbierz({ typ: "stan", aktywna: true, sterowanie: "agent", adres: "https://przyklad.pl/", tytul: "Przykład" });
    });
    await klatka();
    expect(rysowania).toHaveBeenCalledTimes(1);
    const plotno = screen.getByRole("img", { name: /Podgląd przeglądarki na żywo: Przykład/ }) as HTMLCanvasElement;
    expect(plotno.tagName).toBe("CANVAS");
    expect(plotno.width).toBe(720);
    expect((screen.getByLabelText("Adres strony") as HTMLInputElement).value).toBe("https://przyklad.pl/");
  });

  it("gubi pośrednie klatki, gdy poprzednia jeszcze się dekoduje", async () => {
    await polacz();
    await act(async () => {
      for (let i = 0; i < 5; i++) gniazdo().odbierz({ typ: "klatka", w: 1440, h: 900, t: teraz.ms, s: teraz.ms, dane: "QUJD" });
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    // pierwsza i ostatnia (zamiast wszystkich pięciu)
    expect(rysowania).toHaveBeenCalledTimes(2);
  });

  it("mierzy opóźnienie od znacznika czasu klatki do wyświetlenia", async () => {
    const kanal = await polacz();
    await klatka(teraz.ms - 120);
    expect(kanal.opoznienia.ostatni).toBe(120);
  });

  it("bez przejęcia nie przekazuje myszy ani klawiatury, a przyciski nawigacji są wyłączone", async () => {
    await polacz();
    await klatka();
    const plotno = screen.getByRole("img") as HTMLCanvasElement;
    fireEvent.pointerDown(plotno, { clientX: 460, clientY: 275, pointerId: 1 });
    fireEvent.keyDown(plotno, { key: "a", code: "KeyA" });
    expect(gniazdo().typy("mysz")).toHaveLength(0);
    expect(gniazdo().typy("klawisz")).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Wstecz" }).getAttribute("aria-disabled")).toBe("true");
    expect((screen.getByLabelText("Adres strony") as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByRole("button", { name: "Przejmij" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Oddaj agentowi" })).toBeNull();
    expect(screen.getByText("Steruje agent")).toBeTruthy();
  });

  it("„Przejmij” wysyła żądanie, a stan z serwera przełącza na „Oddaj agentowi”", async () => {
    await polacz();
    fireEvent.click(screen.getByRole("button", { name: "Przejmij" }));
    expect(gniazdo().typy("przejmij")).toHaveLength(1);
    await act(async () => {
      gniazdo().odbierz({ typ: "stan", aktywna: true, sterowanie: "uzytkownik", adres: "https://przyklad.pl/", tytul: "Przykład" });
    });
    expect(screen.getByText("Steruje użytkownik")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("agent czeka");
    fireEvent.click(screen.getByRole("button", { name: "Oddaj agentowi" }));
    expect(gniazdo().typy("oddaj")).toHaveLength(1);
    await act(async () => {
      gniazdo().odbierz({ typ: "stan", aktywna: true, sterowanie: "agent", adres: "", tytul: "" });
    });
    expect(screen.getByRole("button", { name: "Przejmij" })).toBeTruthy();
  });

  it("po przejęciu mapuje współrzędne na piksele strony i przekazuje kliknięcie", async () => {
    await polacz({ sterowanie: "uzytkownik" });
    await klatka();
    const plotno = screen.getByRole("img") as HTMLCanvasElement;
    // środek canvasu (460, 275) = środek strony 1440 × 900
    fireEvent.pointerDown(plotno, { clientX: 460, clientY: 275, pointerId: 1, button: 0, pointerType: "mouse" });
    fireEvent.pointerUp(plotno, { clientX: 460, clientY: 275, pointerId: 1, button: 0, pointerType: "mouse" });
    const mysz = gniazdo().typy("mysz");
    expect(mysz).toMatchObject([
      { zdarzenie: "wcisnieto", x: 720, y: 450, przycisk: "lewy" },
      { zdarzenie: "puszczono", x: 720, y: 450, przycisk: "lewy" },
    ]);
  });

  it("dotyk: krótkie dotknięcie to kliknięcie, przeciągnięcie to przewijanie", async () => {
    await polacz({ sterowanie: "uzytkownik" });
    await klatka();
    const plotno = screen.getByRole("img") as HTMLCanvasElement;
    fireEvent.pointerDown(plotno, { clientX: 200, clientY: 100, pointerId: 2, pointerType: "touch" });
    fireEvent.pointerUp(plotno, { clientX: 200, clientY: 100, pointerId: 2, pointerType: "touch" });
    expect(gniazdo().typy("mysz").map((m) => m.zdarzenie)).toEqual(["wcisnieto", "puszczono"]);

    fireEvent.pointerDown(plotno, { clientX: 200, clientY: 300, pointerId: 3, pointerType: "touch" });
    fireEvent.pointerMove(plotno, { clientX: 200, clientY: 250, pointerId: 3, pointerType: "touch" });
    fireEvent.pointerUp(plotno, { clientX: 200, clientY: 250, pointerId: 3, pointerType: "touch" });
    const kola = gniazdo().typy("mysz").filter((m) => m.zdarzenie === "kolo");
    expect(kola).toHaveLength(1);
    expect((kola[0] as { dy: number }).dy).toBeCloseTo(100, 5); // 50 px na ekranie = 100 px strony (skala 2)
    expect(gniazdo().typy("mysz")).toHaveLength(3); // przeciągnięcie nie kończy się kliknięciem
  });

  it("przewijanie kółkiem i klawiatura trafiają do przeglądarki, a Shift+Esc wychodzi z podglądu", async () => {
    await polacz({ sterowanie: "uzytkownik" });
    await klatka();
    const plotno = screen.getByRole("img") as HTMLCanvasElement;
    fireEvent.wheel(plotno, { clientX: 460, clientY: 275, deltaY: 100 });
    expect(gniazdo().typy("mysz").at(-1)).toMatchObject({ zdarzenie: "kolo", dy: 100 });
    fireEvent.keyDown(plotno, { key: "ł", code: "KeyL", ctrlKey: true });
    fireEvent.keyUp(plotno, { key: "ł", code: "KeyL" });
    expect(gniazdo().typy("klawisz")).toMatchObject([
      { zdarzenie: "wcisnieto", klawisz: "ł", kod: "KeyL", modyfikatory: 2 },
      { zdarzenie: "puszczono", klawisz: "ł" },
    ]);
    fireEvent.keyDown(plotno, { key: "Escape", code: "Escape", shiftKey: true });
    expect(gniazdo().typy("klawisz")).toHaveLength(2);
  });

  it("pasek adresu wysyła nawigację po przejęciu, a bez sesji przeglądarki od razu", async () => {
    const kanal = nowyKanal();
    render(<PrzegladarkaNaZywo kanal={kanal} />);
    await act(async () => {
      gniazdo().otworz();
      gniazdo().odbierz({ typ: "stan", aktywna: false, sterowanie: "agent", adres: "", tytul: "" });
    });
    expect(screen.getByRole("status").textContent).toContain("nie jest teraz otwarta");
    const pole = screen.getByLabelText("Adres strony") as HTMLInputElement;
    expect(pole.disabled).toBe(false);
    fireEvent.change(pole, { target: { value: "przyklad.pl/cennik" } });
    fireEvent.click(screen.getByRole("button", { name: "Otwórz" }));
    expect(gniazdo().typy("nawiguj")).toEqual([{ typ: "nawiguj", adres: "przyklad.pl/cennik" }]);
  });

  it("błąd serwera (np. adres zablokowany) trafia do komunikatu stanu", async () => {
    await polacz({ sterowanie: "uzytkownik" });
    await act(async () => {
      gniazdo().odbierz({ typ: "blad", kod: "adres", komunikat: "Nie można otworzyć tego adresu: adres wewnętrzny" });
    });
    expect(screen.getByRole("status").textContent).toContain("adres wewnętrzny");
  });

  it("„Wskaż element” włącza tryb i pokazuje opis oraz obrys klikniętego elementu", async () => {
    await polacz({ sterowanie: "uzytkownik" });
    await klatka();
    const przycisk = screen.getByRole("button", { name: "Wskaż element" });
    expect(przycisk.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(przycisk);
    expect(gniazdo().typy("wskazywanie")).toEqual([{ typ: "wskazywanie", wlacz: true }]);
    await act(async () => {
      gniazdo().odbierz({
        typ: "wskazano",
        wezel: { selektor: "main > button#kup", znacznik: "button", atrybuty: { id: "kup" }, outerHTML: "<button id=\"kup\">Kup</button>", pudelko: { szerokosc: 200, wysokosc: 60, margines: [0, 0, 0, 0], ramka: [0, 0, 0, 0], wypelnienie: [0, 0, 0, 0] } },
        obrys: { x: 144, y: 90, w: 288, h: 180 },
      });
    });
    const obrys = screen.getByTestId("obrys-elementu");
    expect(obrys.style.left).toBe("10%");
    expect(obrys.style.width).toBe("20%");
    expect(screen.getByRole("tab", { name: /Elementy/ }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByTestId("opis-elementu").textContent).toContain("main > button#kup");
  });

  it("w trybie wskazywania obrys idzie za wskaźnikiem, a po wyłączeniu znika", async () => {
    await polacz({ sterowanie: "uzytkownik" });
    await klatka();
    await act(async () => {
      gniazdo().odbierz({ typ: "najazd", obrys: { x: 720, y: 450, w: 144, h: 90 } });
    });
    expect(screen.getByTestId("obrys-elementu").style.left).toBe("50%");
    await act(async () => {
      gniazdo().odbierz({ typ: "najazd", obrys: null });
    });
    expect(screen.queryByTestId("obrys-elementu")).toBeNull();
  });

  it("konsola i sieć pokazują wpisy strony w zakładkach", async () => {
    await polacz();
    await act(async () => {
      gniazdo().odbierz({ typ: "konsola", poziom: "error", tekst: "Uncaught TypeError", zrodlo: "app.js", wiersz: 12, czas: 1 });
      gniazdo().odbierz({ typ: "siec", metoda: "GET", adres: "https://przyklad.pl/api", status: 500, czasMs: 80, rodzaj: "fetch" });
    });
    expect(screen.getByText(/Uncaught TypeError/)).toBeTruthy();
    expect(screen.getByRole("tab", { name: /Konsola \(1\)/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: /Sieć/ }));
    expect(screen.getByText("https://przyklad.pl/api")).toBeTruthy();
    expect(screen.getByText("80 ms")).toBeTruthy();
  });

  it("używa panelu narzędzi podanego przez osadzającego i przekazuje mu źródło inspekcji", async () => {
    const kanal = nowyKanal();
    const panel = vi.fn(() => <div data-testid="panel-w5" />);
    render(<PrzegladarkaNaZywo kanal={kanal} renderujNarzedzia={panel} />);
    expect(screen.getByTestId("panel-w5")).toBeTruthy();
    expect(panel).toHaveBeenCalledWith(kanal);
    expect(screen.queryByRole("tablist")).toBeNull();
  });

  it("po zerwaniu pokazuje stan ponownego łączenia i łączy się sam", async () => {
    vi.useFakeTimers();
    try {
      await polacz();
      await act(async () => gniazdo().zamknij(1006));
      expect(screen.getByRole("status").textContent).toContain("łączenie ponowne");
      const przed = AtrapaGniazda.wszystkie.length;
      await act(async () => {
        vi.advanceTimersByTime(60);
      });
      expect(AtrapaGniazda.wszystkie.length).toBe(przed + 1);
      await act(async () => gniazdo().otworz());
      expect(screen.getByRole("status").textContent).not.toContain("łączenie ponowne");
    } finally {
      vi.useRealTimers();
    }
  });

  it("po zamknięciu z powodu bezczynności daje przycisk ręcznego połączenia", async () => {
    await polacz();
    await act(async () => gniazdo().zamknij(4408));
    expect(screen.getByRole("status").textContent).toContain("10 minutach");
    const liczba = AtrapaGniazda.wszystkie.length;
    fireEvent.click(screen.getByRole("button", { name: "Połącz ponownie" }));
    expect(AtrapaGniazda.wszystkie.length).toBe(liczba + 1);
  });

  it("konto próbne widzi tylko komunikat odmowy, bez paska i narzędzi", async () => {
    await polacz();
    await act(async () => gniazdo().zamknij(4405));
    expect(screen.getByRole("status").textContent).toBe(
      "Przeglądarka agenta jest dostępna w planach z subskrypcją – wybierz plan w „Twój plan”.",
    );
    expect(screen.queryByRole("button", { name: "Przejmij" })).toBeNull();
    expect(screen.queryByText("Łączenie z przeglądarką…")).toBeNull();
    expect(screen.queryByRole("button", { name: "Połącz ponownie" })).toBeNull();
  });

  it("konto próbne dostaje odnośnik do planów, a w oknie roboczym otwiera moduł „Twój plan” w panelu", async () => {
    await polacz();
    await act(async () => gniazdo().zamknij(4405));
    const odnosnik = screen.getByRole("link", { name: "Zobacz plany" });
    expect(odnosnik.getAttribute("href")).toBe("/m/plan");
    cleanup();

    const otworzTutaj = vi.fn();
    const kanal = nowyKanal();
    render(
      <DostawcaPaneli value={{ otworzObok: vi.fn(), otworzTutaj, dolaczDoRozmowy: vi.fn(), wynikiRozmowy: [] }}>
        <PrzegladarkaNaZywo kanal={kanal} />
      </DostawcaPaneli>,
    );
    await act(async () => {
      gniazdo().otworz();
    });
    await act(async () => gniazdo().zamknij(4405));
    fireEvent.click(screen.getByRole("link", { name: "Zobacz plany" }));
    expect(otworzTutaj).toHaveBeenCalledWith({ rodzaj: "modul", modul: "platnosci" });
  });
});

describe("PrzegladarkaNaZywo – adres początkowy", () => {
  it("otwiera adres raz, gdy przeglądarka konta nie jest jeszcze otwarta", async () => {
    const kanal = nowyKanal();
    render(<PrzegladarkaNaZywo kanal={kanal} adresPoczatkowy="przyklad.pl" />);
    await act(async () => {
      gniazdo().otworz();
      gniazdo().odbierz({ typ: "stan", aktywna: false, sterowanie: "agent", adres: "", tytul: "" });
    });
    expect(gniazdo().typy("nawiguj")).toEqual([expect.objectContaining({ adres: "przyklad.pl" })]);
    await act(async () => {
      gniazdo().odbierz({ typ: "stan", aktywna: false, sterowanie: "agent", adres: "", tytul: "" });
    });
    expect(gniazdo().typy("nawiguj")).toHaveLength(1);
  });

  it("nie rusza działającej sesji agenta", async () => {
    const kanal = nowyKanal();
    render(<PrzegladarkaNaZywo kanal={kanal} adresPoczatkowy="przyklad.pl" />);
    await act(async () => {
      gniazdo().otworz();
      gniazdo().odbierz({ typ: "stan", aktywna: true, sterowanie: "agent", adres: "https://agent.pl/", tytul: "Agent" });
    });
    expect(gniazdo().typy("nawiguj")).toHaveLength(0);
  });
});
