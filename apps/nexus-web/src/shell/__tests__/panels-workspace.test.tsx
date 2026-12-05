// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/__tests__/panels-workspace.test.tsx
// Responsibility:   Implements panels-workspace.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Okno robocze z panelami: podział z palety i skrótem, adres ?obok=, kontrakt dostawcy (otworzObok,
// otworzTutaj, dolaczDoRozmowy, wynikiRozmowy) i zachowanie paska modułów w panelu aktywnym.

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setDeviceToken } from "../../api";
import type { Route } from "../route";

// Rejestr z dwoma modułami próbnymi: prawdziwy ładuje wszystkie strony modułów, a tu liczy się powłoka.
vi.mock("../../modules/registry", async () => {
  const { useOtwieraniePaneli } = await import("../panels/context-panels");
  const { useState } = await import("react");
  const Sonda = () => {
    const okno = useOtwieraniePaneli();
    const [klikniecia, ustawKlikniecia] = useState(0);
    return (
      <div>
        <h2>Sonda modułu</h2>
        <button type="button" onClick={() => ustawKlikniecia((n) => n + 1)}>
          sonda-stan {klikniecia}
        </button>
        <button type="button" onClick={() => okno?.otworzObok({ rodzaj: "terminal" })}>
          sonda-obok-terminal
        </button>
        <button type="button" onClick={() => okno?.otworzTutaj({ rodzaj: "rozmowa", id: "B" })}>
          sonda-tutaj-rozmowa
        </button>
        <button type="button" onClick={() => okno?.dolaczDoRozmowy("Fragment pliku", { rodzaj: "plikiRozmow", kontekst: "f1" })}>
          sonda-dolacz
        </button>
        <output data-testid="wyniki">{okno?.wynikiRozmowy.map((plik) => plik.name).join(",")}</output>
        <output data-testid="kontrakt">{okno ? "jest" : "brak"}</output>
      </div>
    );
  };
  const Inny = () => <h2>Drugi moduł</h2>;
  const ikona = () => null;
  const MODULES = [
    { id: "sonda", label: "Sonda", description: "Moduł próbny", icon: ikona, order: 1, Page: Sonda },
    { id: "drugi", label: "Drugi", description: "Drugi moduł próbny", icon: ikona, order: 2, Page: Inny },
  ];
  return { MODULES, findModule: (id: string | null) => MODULES.find((m) => m.id === id) };
});

// Rozmowa głosowa potrzebuje mikrofonu; próba sprawdza tylko, w którym panelu i ile razy jest otwarta.
vi.mock("../../voice/voice-mode", () => ({
  VoiceMode: ({ onSend, onClose }: { onSend: (tekst: string) => Promise<boolean>; onClose: () => void }) => (
    <div role="dialog" aria-label="Głos próbny">
      <button type="button" onClick={() => void onSend("powiedziane głosem")}>
        głos-wyslij
      </button>
      <button type="button" onClick={onClose}>
        głos-zamknij
      </button>
    </div>
  ),
}));

vi.mock("../../voice/player", () => ({ unlockAudio: vi.fn() }));

// Sesja Kodu ma własne zależności; próba sprawdza tylko, że powłoka ją podłącza dla rozmowy w trybie code.
vi.mock("../../modules/code/panel-session-code", () => ({
  PanelSesjiKodu: ({ zawartosc }: { zawartosc: { projekt?: string } }) => <p>Sesja Kodu: {zawartosc.projekt}</p>,
}));

// Panel pliku woła kontrakt tak jak prawdziwy: „Przypnij/Odepnij” i przejście do następnego wyniku.
vi.mock("../panels/panel-file", async () => {
  const { useOtwieraniePaneli } = await import("../panels/context-panels");
  type Plik = { rodzaj: "plik"; zrodlo: { rodzaj: "plikiRozmow"; kontekst: string }; sciezka: string; nazwa: string; mime: string; przypiety?: boolean };
  const PanelPliku = ({ zawartosc }: { zawartosc: Plik }) => {
    const okno = useOtwieraniePaneli();
    const nastepny: Plik = { ...zawartosc, zrodlo: { rodzaj: "plikiRozmow", kontekst: "f3" }, sciezka: "cennik.xlsx", nazwa: "cennik.xlsx" };
    return (
      <div>
        <p>Plik: {zawartosc.nazwa}</p>
        <button type="button" onClick={() => okno?.otworzTutaj({ ...zawartosc, przypiety: !zawartosc.przypiety })}>
          plik-przypnij
        </button>
        <button type="button" onClick={() => okno?.otworzTutaj(nastepny)}>
          plik-nastepny
        </button>
      </div>
    );
  };
  return { PanelPliku };
});

const { Workspace } = await import("../workspace");

const json = (dane: unknown, status = 200) =>
  new Response(JSON.stringify(dane), { status, headers: { "Content-Type": "application/json" } });

const plik = (id: string, nazwa: string) => ({ id, name: nazwa, mime: "text/plain", size: 10 });
const LISTA = [
  { id: "A", title: "Oferta dla klienta", updated_at: "2026-09-30T08:00:00Z", active: false },
  { id: "B", title: "Notatki ze spotkania", updated_at: "2026-09-30T07:00:00Z", active: false },
];
const SZCZEGOLY: Record<string, unknown> = {
  A: {
    id: "A",
    title: "Oferta dla klienta",
    files: [],
    active_run: null,
    turns: [
      { type: "user", id: 1, text: "Przygotuj ofertę", files: [plik("f1", "brief.txt")], created_at: "2026-09-30T08:00:00Z" },
      {
        type: "assistant",
        run_id: "r1",
        status: "done",
        error: "",
        created_at: "2026-09-30T08:01:00Z",
        items: [
          { kind: "tool", tool_use_id: "t1", name: "x", status: "ok", summary: "", files: [plik("f2", "oferta.pdf"), plik("f1", "brief.txt")] },
          { kind: "text", text: "Gotowe" },
          { kind: "tool", tool_use_id: "t2", name: "x", status: "ok", summary: "", files: [plik("f3", "cennik.xlsx")] },
        ],
      },
    ],
  },
  B: { id: "B", title: "Notatki ze spotkania", files: [], active_run: null, turns: [] },
};

let glosDostepny = false;

function atrapa() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (adres: string) => {
      if (adres === "/api/conversations") return json(LISTA);
      const rozmowa = adres.match(/^\/api\/conversations\/([AB])$/);
      if (rozmowa) return json(SZCZEGOLY[rozmowa[1]!]);
      if (adres.startsWith("/api/voice/config")) return json({ available: glosDostepny, voices: [], default_voice: "" });
      if (adres.match(/^\/api\/conversations\/[AB]\/messages$/)) return json({ run_id: "run-1" }, 202);
      if (adres.includes("tasks")) return json([]);
      return json({});
    }),
  );
}

const PLIK_F1 = {
  rodzaj: "plik",
  zrodlo: { rodzaj: "plikiRozmow", kontekst: "f1" },
  sciezka: "brief.txt",
  nazwa: "brief.txt",
  mime: "text/plain",
};

const chat = (id: string | null, obok?: { rodzaj: "rozmowa" | "modul"; id: string }): Route => ({
  view: "chat",
  conversationId: id,
  ...(obok ? { obok } : {}),
});
const modul = (id: string): Route => ({ view: "module", moduleId: id });

const sendMessage = vi.spyOn(api, "sendMessage");

function otworz(route: Route) {
  const navigate = vi.fn();
  render(<Workspace username="Anna" cloudUrl="" route={route} navigate={navigate} onLoggedOut={() => undefined} />);
  return navigate;
}

const panele = () => document.querySelectorAll("[data-panel]");
const lewy = () => screen.getByRole("region", { name: /Panel lewy/ });
const prawy = () => screen.getByRole("region", { name: /Panel prawy/ });
const zapisanyUklad = () => JSON.parse(localStorage.getItem("nexus-uklad-paneli:v1") ?? "null");

// jsdom nie ma `HTMLDialogElement.close()`, a paleta zamyka się nim po uruchomieniu pozycji.
const bezZamkniecia = typeof HTMLDialogElement.prototype.close !== "function";

beforeEach(() => {
  if (bezZamkniecia) {
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.removeAttribute("open");
    };
  }
  setDeviceToken(null);
  glosDostepny = false;
  sendMessage.mockClear();
  localStorage.clear();
  localStorage.setItem("nexus:co-tu-jest", "1");
  (window as { innerWidth: number }).innerWidth = 1440;
  atrapa();
});

afterEach(() => {
  cleanup();
  if (bezZamkniecia) Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("okno robocze – jeden panel", () => {
  it("rozmowa z adresu w jednym panelu: bez rozdzielacza i bez paska panelu", async () => {
    otworz(chat("A"));
    expect(await screen.findByText("Przygotuj ofertę")).toBeTruthy();
    expect(screen.queryByRole("separator")).toBeNull();
    expect(screen.queryByRole("button", { name: /Menu panelu/ })).toBeNull();
    expect(panele().length).toBe(1);
  });

  it("moduł z adresu w jednym panelu, a kontrakt dostawcy jest dostępny dla modułu", async () => {
    otworz(modul("sonda"));
    expect(await screen.findByText("Sonda modułu")).toBeTruthy();
    expect(screen.getByTestId("kontrakt").textContent).toBe("jest");
  });
});

describe("okno robocze – podział", () => {
  it("skrót Ctrl+\\ dzieli okno: druga, nowa rozmowa obok i fokus w niej", async () => {
    otworz(chat("A"));
    await screen.findByText("Przygotuj ofertę");
    fireEvent.keyDown(window, { key: "\\", ctrlKey: true });
    await waitFor(() => expect(panele().length).toBe(2));
    expect(screen.getByRole("separator")).toBeTruthy();
    expect(prawy().hasAttribute("data-aktywny")).toBe(true);
    expect(zapisanyUklad().panele[1]).toEqual({ rodzaj: "rozmowa", id: null });
  });

  it("Ctrl+\\ przy dwóch panelach przenosi fokus na drugi, nie zmienia układu", async () => {
    otworz(chat("A", { rodzaj: "rozmowa", id: "B" }));
    await screen.findByText("Przygotuj ofertę");
    expect(lewy().hasAttribute("data-aktywny")).toBe(true);
    fireEvent.keyDown(window, { key: "\\", ctrlKey: true });
    await waitFor(() => expect(prawy().hasAttribute("data-aktywny")).toBe(true));
    expect(panele().length).toBe(2);
  });

  it("Ctrl+Alt+strzałki przenoszą fokus między panelami", async () => {
    otworz(chat("A", { rodzaj: "rozmowa", id: "B" }));
    await screen.findByText("Przygotuj ofertę");
    fireEvent.keyDown(window, { key: "ArrowRight", ctrlKey: true, altKey: true });
    await waitFor(() => expect(prawy().hasAttribute("data-aktywny")).toBe(true));
    fireEvent.keyDown(window, { key: "ArrowLeft", ctrlKey: true, altKey: true });
    await waitFor(() => expect(lewy().hasAttribute("data-aktywny")).toBe(true));
  });

  it("paleta ma polecenia „Podziel okno” (ze skrótem) i „Terminal”", async () => {
    otworz(chat("A"));
    await screen.findByText("Przygotuj ofertę");
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const pole = await screen.findByRole("combobox");
    fireEvent.change(pole, { target: { value: "podziel" } });
    const pozycja = await screen.findByRole("option", { name: /Podziel okno/ });
    expect(within(pozycja).getByText("\\")).toBeTruthy();
    fireEvent.keyDown(pole, { key: "Enter" });
    await waitFor(() => expect(panele().length).toBe(2));
  });

  it("polecenie „Terminal” z palety otwiera terminal obok", async () => {
    otworz(chat("A"));
    await screen.findByText("Przygotuj ofertę");
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const pole = await screen.findByRole("combobox");
    fireEvent.change(pole, { target: { value: "terminal" } });
    await screen.findByRole("option", { name: /^Terminal/ });
    fireEvent.keyDown(pole, { key: "Enter" });
    await waitFor(() => expect(zapisanyUklad().panele[1]).toEqual({ rodzaj: "terminal" }));
  });
});

describe("okno robocze – adres", () => {
  it("?obok= odtwarza dwie rozmowy z tytułami na panelach", async () => {
    otworz(chat("A", { rodzaj: "rozmowa", id: "B" }));
    await waitFor(() => expect(lewy().getAttribute("aria-label")).toContain("Oferta dla klienta"));
    await waitFor(() => expect(prawy().getAttribute("aria-label")).toContain("Notatki ze spotkania"));
    expect(zapisanyUklad().panele).toEqual([
      { rodzaj: "rozmowa", id: "A" },
      { rodzaj: "rozmowa", id: "B" },
    ]);
  });

  it("?obok=m:<moduł> pokazuje moduł obok rozmowy; nieznany moduł jest pomijany", async () => {
    otworz(chat("A", { rodzaj: "modul", id: "sonda" }));
    expect(await screen.findByText("Sonda modułu")).toBeTruthy();
    expect(panele().length).toBe(2);
    cleanup();
    localStorage.clear();
    otworz(chat("A", { rodzaj: "modul", id: "nie-ma-takiego" }));
    await screen.findByText("Przygotuj ofertę");
    expect(panele().length).toBe(1);
  });

  it("adres z zapisanym układem: układ bez adresu (terminal obok) wraca po przeładowaniu", async () => {
    localStorage.setItem(
      "nexus-uklad-paneli:v1",
      JSON.stringify({ panele: [{ rodzaj: "rozmowa", id: "A" }, { rodzaj: "terminal" }], proporcja: 0.6, aktywny: 1 }),
    );
    otworz(chat("A"));
    await screen.findByText("Przygotuj ofertę");
    expect(panele().length).toBe(2);
    expect(prawy().hasAttribute("data-aktywny")).toBe(true);
  });

  it("adres innej rozmowy niż zapisany układ wygrywa z zapisem", async () => {
    localStorage.setItem(
      "nexus-uklad-paneli:v1",
      JSON.stringify({ panele: [{ rodzaj: "rozmowa", id: "B" }, { rodzaj: "terminal" }], proporcja: 0.6, aktywny: 1 }),
    );
    otworz(chat("A"));
    await screen.findByText("Przygotuj ofertę");
    expect(panele().length).toBe(1);
  });

  it("układ zmieniony w oknie zapisuje się w adresie bez nowego wpisu w historii", async () => {
    const navigate = otworz(chat("A"));
    await screen.findByText("Przygotuj ofertę");
    fireEvent.keyDown(window, { key: "\\", ctrlKey: true });
    await waitFor(() => expect(panele().length).toBe(2));
    // Nowa rozmowa obok nie ma adresu, więc adres zostaje `/c/A`.
    expect(navigate).not.toHaveBeenCalledWith(expect.stringContaining("?obok="), expect.anything());
    fireEvent.click(screen.getByRole("button", { name: "Menu panelu prawego" }));
    fireEvent.click(within(prawy()).getByRole("button", { name: "Zamknij panel" }));
    await waitFor(() => expect(panele().length).toBe(1));
  });
});

describe("okno robocze – zamiana paneli", () => {
  it("wersja robocza idzie za swoją rozmową po „Zamień panele” i nie trafia do drugiej", async () => {
    otworz(chat("A", { rodzaj: "rozmowa", id: "B" }));
    await screen.findByText("Przygotuj ofertę");
    const poleLewe = within(lewy()).getByLabelText("Wiadomość do Nexusa") as HTMLTextAreaElement;
    fireEvent.change(poleLewe, { target: { value: "robocza dla A" } });
    fireEvent.click(screen.getByRole("button", { name: "Menu panelu lewego" }));
    fireEvent.click(within(lewy()).getByRole("button", { name: "Zamień panele" }));
    await waitFor(() => expect(zapisanyUklad().panele[0]).toEqual({ rodzaj: "rozmowa", id: "B" }));
    // Rozmowa A jest teraz po prawej i tam wraca jej wersja robocza; rozmowa B po lewej zostaje pusta.
    await waitFor(() => {
      const pola = screen.getAllByLabelText("Wiadomość do Nexusa") as HTMLTextAreaElement[];
      expect(pola.map((pole) => pole.value)).toEqual(["", "robocza dla A"]);
    });
  });

  it("zamiana paneli zmienia adres: druga rozmowa staje się główną", async () => {
    const navigate = otworz(chat("A", { rodzaj: "rozmowa", id: "B" }));
    await screen.findByText("Przygotuj ofertę");
    fireEvent.click(screen.getByRole("button", { name: "Menu panelu lewego" }));
    fireEvent.click(within(lewy()).getByRole("button", { name: "Zamień panele" }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/c/B?obok=A", true));
  });
});

describe("okno robocze – kontrakt dostawcy paneli", () => {
  it("otworzObok: druga zawartość obok, w panelu aktywnym zostaje moduł", async () => {
    otworz(modul("sonda"));
    fireEvent.click(await screen.findByRole("button", { name: "sonda-obok-terminal" }));
    await waitFor(() => expect(panele().length).toBe(2));
    expect(zapisanyUklad().panele).toEqual([{ rodzaj: "modul", modul: "sonda" }, { rodzaj: "terminal" }]);
    expect(zapisanyUklad().aktywny).toBe(1);
  });

  it("podział okna i zamknięcie drugiego panelu nie odmontowują modułu w panelu, który zostaje", async () => {
    otworz(modul("sonda"));
    fireEvent.click(await screen.findByRole("button", { name: "sonda-stan 0" }));
    fireEvent.click(screen.getByRole("button", { name: "sonda-obok-terminal" }));
    await waitFor(() => expect(panele().length).toBe(2));
    expect(screen.getByRole("button", { name: "sonda-stan 1" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Menu panelu prawego" }));
    fireEvent.click(within(prawy()).getByRole("button", { name: /Zamknij panel/ }));
    await waitFor(() => expect(panele().length).toBe(1));
    expect(screen.getByRole("button", { name: "sonda-stan 1" })).toBeTruthy();
  });

  it("pliki z Plików (zdarzenie „Użyj w rozmowie”) trafiają do pola wiadomości i wiadomości przez identyfikator", async () => {
    otworz(chat("A"));
    await screen.findByText("Przygotuj ofertę");
    const zdarzenie = new CustomEvent("nexus:pliki-do-rozmowy", {
      cancelable: true,
      detail: { pliki: [{ id: "p-7", nazwa: "umowa.pdf", mime: "application/pdf" }] },
    });
    act(() => {
      window.dispatchEvent(zdarzenie);
    });
    expect(zdarzenie.defaultPrevented).toBe(true);
    expect(await screen.findByText("umowa.pdf")).toBeTruthy();
    expect(screen.getByText("z Plików")).toBeTruthy();
    const pole = screen.getByRole("textbox", { name: /Wiadomość|Napisz/ });
    fireEvent.change(pole, { target: { value: "Streść umowę" } });
    fireEvent.keyDown(pole, { key: "Enter" });
    await waitFor(() => expect(sendMessage).toHaveBeenCalled());
    expect(sendMessage.mock.calls[0]![2]).toEqual(["p-7"]);
  });

  it("zdarzenie bez poprawnych plików nie jest odbierane", async () => {
    otworz(chat("A"));
    await screen.findByText("Przygotuj ofertę");
    const zdarzenie = new CustomEvent("nexus:pliki-do-rozmowy", { cancelable: true, detail: { pliki: [{ nazwa: "x" }] } });
    act(() => {
      window.dispatchEvent(zdarzenie);
    });
    expect(zdarzenie.defaultPrevented).toBe(false);
  });

  it("otworzTutaj: zawartość panelu aktywnego jest podmieniana", async () => {
    const navigate = otworz(modul("sonda"));
    fireEvent.click(await screen.findByRole("button", { name: "sonda-tutaj-rozmowa" }));
    await waitFor(() => expect(zapisanyUklad().panele).toEqual([{ rodzaj: "rozmowa", id: "B" }]));
    expect(navigate).toHaveBeenCalledWith("/c/B", false);
  });

  it("otworzTutaj rozmowy otwartej w drugim panelu przenosi tylko fokus", async () => {
    otworz(modul("sonda"));
    // Moduł obok rozmowy B; sonda woła otworzTutaj(B) – B już jest w oknie.
    cleanup();
    localStorage.setItem(
      "nexus-uklad-paneli:v1",
      JSON.stringify({ panele: [{ rodzaj: "modul", modul: "sonda" }, { rodzaj: "rozmowa", id: "B" }], proporcja: 0.5, aktywny: 0 }),
    );
    otworz(modul("sonda"));
    fireEvent.click(await screen.findByRole("button", { name: "sonda-tutaj-rozmowa" }));
    await waitFor(() => expect(zapisanyUklad().aktywny).toBe(1));
    expect(zapisanyUklad().panele[0]).toEqual({ rodzaj: "modul", modul: "sonda" });
  });

  it("przypięcie pliku w panelu z kontraktu: „Przypnij” i „Odepnij” zmieniają panel", async () => {
    localStorage.setItem(
      "nexus-uklad-paneli:v1",
      JSON.stringify({ panele: [{ rodzaj: "modul", modul: "sonda" }, PLIK_F1], proporcja: 0.5, aktywny: 1 }),
    );
    otworz(modul("sonda"));
    fireEvent.click(await screen.findByRole("button", { name: "plik-przypnij" }));
    await waitFor(() => expect(zapisanyUklad().panele[1]).toEqual({ ...PLIK_F1, przypiety: true }));
    fireEvent.click(screen.getByRole("button", { name: "plik-przypnij" }));
    await waitFor(() => expect(zapisanyUklad().panele[1].przypiety).toBeFalsy());
    expect(zapisanyUklad().panele[1]).toMatchObject(PLIK_F1);
  });

  it("następny wynik w przypiętym panelu zastępuje ten panel, drugi panel zostaje", async () => {
    localStorage.setItem(
      "nexus-uklad-paneli:v1",
      JSON.stringify({ panele: [{ rodzaj: "modul", modul: "sonda" }, { ...PLIK_F1, przypiety: true }], proporcja: 0.5, aktywny: 1 }),
    );
    otworz(modul("sonda"));
    fireEvent.click(await screen.findByRole("button", { name: "plik-nastepny" }));
    await waitFor(() => expect(zapisanyUklad().panele[1]).toMatchObject({ sciezka: "cennik.xlsx", przypiety: true }));
    expect(zapisanyUklad().panele[0]).toEqual({ rodzaj: "modul", modul: "sonda" });
  });

  it("dolaczDoRozmowy: tekst trafia do pola rozmowy w sąsiednim panelu, gdy aktywny jest moduł", async () => {
    localStorage.setItem(
      "nexus-uklad-paneli:v1",
      JSON.stringify({ panele: [{ rodzaj: "modul", modul: "sonda" }, { rodzaj: "rozmowa", id: "B" }], proporcja: 0.5, aktywny: 0 }),
    );
    otworz(modul("sonda"));
    fireEvent.click(await screen.findByRole("button", { name: "sonda-dolacz" }));
    const pole = (await within(prawy()).findByLabelText("Wiadomość do Nexusa")) as HTMLTextAreaElement;
    await waitFor(() => expect(pole.value).toBe("Fragment pliku"));
  });

  it("dolaczDoRozmowy: dopisuje po istniejącej treści pola panelu aktywnego", async () => {
    localStorage.setItem(
      "nexus-uklad-paneli:v1",
      JSON.stringify({ panele: [{ rodzaj: "rozmowa", id: "B" }, { rodzaj: "modul", modul: "sonda" }], proporcja: 0.5, aktywny: 1 }),
    );
    otworz(chat("B", { rodzaj: "modul", id: "sonda" }));
    const pole = (await within(lewy()).findByLabelText("Wiadomość do Nexusa")) as HTMLTextAreaElement;
    // Aktywny jest moduł, więc tekst idzie do sąsiedniej rozmowy; istniejąca treść zostaje.
    fireEvent.change(pole, { target: { value: "Moja uwaga" } });
    fireEvent.click(screen.getByRole("button", { name: "sonda-dolacz" }));
    await waitFor(() => expect(pole.value).toBe("Moja uwaga\n\nFragment pliku"));
  });

  it("dolaczDoRozmowy bez panelu z rozmową otwiera nową rozmowę obok", async () => {
    otworz(modul("sonda"));
    fireEvent.click(await screen.findByRole("button", { name: "sonda-dolacz" }));
    await waitFor(() => expect(zapisanyUklad().panele[1]).toEqual({ rodzaj: "rozmowa", id: null }));
    const pole = (await within(prawy()).findByLabelText("Wiadomość do Nexusa")) as HTMLTextAreaElement;
    await waitFor(() => expect(pole.value).toBe("Fragment pliku"));
  });

  it("wynikiRozmowy: pliki rozmowy z panelu rozmowy w kolejności pojawienia się, bez powtórzeń", async () => {
    localStorage.setItem(
      "nexus-uklad-paneli:v1",
      JSON.stringify({ panele: [{ rodzaj: "modul", modul: "sonda" }, { rodzaj: "rozmowa", id: "A" }], proporcja: 0.5, aktywny: 0 }),
    );
    otworz(modul("sonda"));
    await waitFor(() => expect(screen.getByTestId("wyniki").textContent).toBe("brief.txt,oferta.pdf,cennik.xlsx"));
  });

  it("wynikiRozmowy są puste, gdy w oknie nie ma rozmowy", async () => {
    otworz(modul("sonda"));
    await screen.findByText("Sonda modułu");
    expect(screen.getByTestId("wyniki").textContent).toBe("");
  });
});

describe("okno robocze – pasek modułów w panelu aktywnym", () => {
  it("wybór modułu podmienia zawartość panelu aktywnego, drugi panel zostaje", async () => {
    localStorage.setItem(
      "nexus-uklad-paneli:v1",
      JSON.stringify({ panele: [{ rodzaj: "rozmowa", id: "A" }, { rodzaj: "rozmowa", id: "B" }], proporcja: 0.5, aktywny: 1 }),
    );
    otworz(chat("A", { rodzaj: "rozmowa", id: "B" }));
    await screen.findByText("Przygotuj ofertę");
    fireEvent.pointerDown(prawy());
    fireEvent.click(screen.getAllByRole("button", { name: /Drugi/ })[0]!);
    await waitFor(() =>
      expect(zapisanyUklad().panele).toEqual([
        { rodzaj: "rozmowa", id: "A" },
        { rodzaj: "modul", modul: "drugi" },
      ]),
    );
    expect(await screen.findByText("Drugi moduł")).toBeTruthy();
  });
});

describe("okno robocze – paski i nagłówki", () => {
  it("dwie rozmowy mają po jednym nagłówku h1 dla czytnika ekranu, a pasek modułów tylko jeden", async () => {
    otworz(chat("A", { rodzaj: "rozmowa", id: "B" }));
    await screen.findByText("Przygotuj ofertę");
    expect(screen.getAllByRole("main").length).toBe(1);
    expect(screen.getAllByRole("heading", { level: 1 }).length).toBe(2);
  });

  it("odsyłacz do pola wiadomości ma cel w panelu aktywnym", async () => {
    otworz(chat("A", { rodzaj: "rozmowa", id: "B" }));
    await screen.findByText("Przygotuj ofertę");
    const odsylacz = screen.getByText("Przejdź do pola wiadomości");
    const cel = document.querySelector(odsylacz.getAttribute("href")!);
    expect(cel).not.toBeNull();
    expect(lewy().contains(cel)).toBe(true);
    act(() => undefined);
  });

  it("odsyłacz do pola wiadomości ma cel także wtedy, gdy panel aktywny to terminal", async () => {
    localStorage.setItem(
      "nexus-uklad-paneli:v1",
      JSON.stringify({ panele: [{ rodzaj: "rozmowa", id: "A" }, { rodzaj: "terminal" }], proporcja: 0.5, aktywny: 1 }),
    );
    otworz(chat("A"));
    await screen.findByText("Przygotuj ofertę");
    const odsylacz = screen.getByText("Przejdź do pola wiadomości");
    expect(lewy().contains(document.querySelector(odsylacz.getAttribute("href")!))).toBe(true);
  });

  it("bez rozmowy w oknie nie ma odsyłacza do pola wiadomości", async () => {
    otworz(modul("sonda"));
    await screen.findByText("Sonda modułu");
    expect(screen.queryByText("Przejdź do pola wiadomości")).toBeNull();
  });
});

describe("okno robocze – działania okna bez rozmowy", () => {
  it("bez panelu z rozmową „Więcej” ma „Podziel okno” i „Terminal”; „Terminal” otwiera terminal obok", async () => {
    otworz(modul("sonda"));
    await screen.findByText("Sonda modułu");
    fireEvent.click(screen.getByRole("button", { name: /Więcej/ }));
    expect(screen.getByRole("menuitem", { name: /Podziel okno/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem", { name: /Terminal/ }));
    await waitFor(() => expect(panele().length).toBe(2));
    expect(screen.getByRole("heading", { level: 1, name: "Terminal" })).toBeTruthy();
  });

  it("„Podziel okno” z „Więcej” otwiera drugą, nową rozmowę", async () => {
    otworz(modul("sonda"));
    await screen.findByText("Sonda modułu");
    fireEvent.click(screen.getByRole("button", { name: /Więcej/ }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Podziel okno/ }));
    await waitFor(() => expect(panele().length).toBe(2));
  });

  it("z rozmową w oknie te działania są w menu konta, a „Więcej” nie jest potrzebne", async () => {
    otworz(chat("A"));
    await screen.findByText("Przygotuj ofertę");
    expect(screen.queryByRole("button", { name: /Więcej/ })).toBeNull();
  });
});

describe("okno robocze – rozmowa głosowa", () => {
  const dwieRozmowy = () => otworz(chat("A", { rodzaj: "rozmowa", id: "B" }));

  it("jedna rozmowa głosowa na okno: włączona w drugim panelu przenosi się, nie dubluje", async () => {
    glosDostepny = true;
    dwieRozmowy();
    await screen.findByText("Przygotuj ofertę");
    fireEvent.click(await within(prawy()).findByRole("button", { name: "Rozmowa głosowa" }));
    expect(await screen.findAllByRole("dialog", { name: "Głos próbny" })).toHaveLength(1);
    fireEvent.click(within(lewy()).getByRole("button", { name: "Rozmowa głosowa" }));
    await waitFor(() => expect(zapisanyUklad().aktywny).toBe(0));
    expect(screen.getAllByRole("dialog", { name: "Głos próbny" })).toHaveLength(1);
  });

  it("głos z paska modułów działa w panelu aktywnym: wypowiedź trafia do jego rozmowy", async () => {
    glosDostepny = true;
    dwieRozmowy();
    await screen.findByText("Przygotuj ofertę");
    await within(prawy()).findByRole("button", { name: "Rozmowa głosowa" });
    fireEvent.pointerDown(prawy());
    fireEvent.click(screen.getAllByRole("button", { name: /^Głos/ })[0]!);
    fireEvent.click(await screen.findByRole("button", { name: "głos-wyslij" }));
    await waitFor(() => expect(sendMessage).toHaveBeenCalled());
    expect(sendMessage.mock.calls[0]![0]).toBe("B");
    expect(sendMessage.mock.calls[0]![1]).toBe("powiedziane głosem");
    expect(sendMessage.mock.calls[0]![3]).toBe(true);
  });

  it("zamknięcie głosu zdejmuje nakładkę", async () => {
    glosDostepny = true;
    dwieRozmowy();
    await screen.findByText("Przygotuj ofertę");
    fireEvent.click(await within(lewy()).findByRole("button", { name: "Rozmowa głosowa" }));
    fireEvent.click(await screen.findByRole("button", { name: "głos-zamknij" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Głos próbny" })).toBeNull());
  });

  it("głos bez skonfigurowanych modeli mowy: komunikat zamiast nakładki", async () => {
    dwieRozmowy();
    await screen.findByText("Przygotuj ofertę");
    fireEvent.click(screen.getAllByRole("button", { name: /^Głos/ })[0]!);
    expect(await screen.findByText(/Rozmowa głosowa jest niedostępna/)).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "Głos próbny" })).toBeNull();
  });
});

describe("okno robocze – sesja Kodu i zmiana adresu", () => {
  it("rozmowa w trybie code z projektem renderuje PanelSesjiKodu", async () => {
    localStorage.setItem(
      "nexus-uklad-paneli:v1",
      JSON.stringify({ panele: [{ rodzaj: "rozmowa", id: "A" }, { rodzaj: "rozmowa", id: null, tryb: "code", projekt: "sklep" }], proporcja: 0.5, aktywny: 1 }),
    );
    otworz(chat("A"));
    expect(await screen.findByText("Sesja Kodu: sklep")).toBeTruthy();
    expect(prawy().getAttribute("aria-label")).toContain("Sesja: sklep");
  });

  it("adres zmieniony z zewnątrz (powiadomienie, „wstecz”) podmienia panel główny", async () => {
    const navigate = vi.fn();
    const wynik = render(<Workspace username="Anna" cloudUrl="" route={chat("A")} navigate={navigate} onLoggedOut={() => undefined} />);
    await screen.findByText("Przygotuj ofertę");
    wynik.rerender(<Workspace username="Anna" cloudUrl="" route={chat("B")} navigate={navigate} onLoggedOut={() => undefined} />);
    await waitFor(() => expect(zapisanyUklad().panele).toEqual([{ rodzaj: "rozmowa", id: "B" }]));
    // Układ już zgadza się z adresem, więc powłoka nie wypycha go z powrotem.
    expect(navigate).not.toHaveBeenCalled();
  });

  it("adres z ?obok= zastępuje oba panele, adres modułu – panel główny, drugi zostaje", async () => {
    const navigate = vi.fn();
    const wynik = render(<Workspace username="Anna" cloudUrl="" route={chat("A")} navigate={navigate} onLoggedOut={() => undefined} />);
    await screen.findByText("Przygotuj ofertę");
    wynik.rerender(
      <Workspace username="Anna" cloudUrl="" route={chat("A", { rodzaj: "rozmowa", id: "B" })} navigate={navigate} onLoggedOut={() => undefined} />,
    );
    await waitFor(() => expect(panele().length).toBe(2));
    wynik.rerender(<Workspace username="Anna" cloudUrl="" route={modul("sonda")} navigate={navigate} onLoggedOut={() => undefined} />);
    await waitFor(() =>
      expect(zapisanyUklad().panele).toEqual([{ rodzaj: "modul", modul: "sonda" }, { rodzaj: "rozmowa", id: "B" }]),
    );
  });
});

describe("wylogowanie", () => {
  async function wylogujZMenu(wyloguj: string) {
    atrapa();
    vi.spyOn(api, "logout").mockResolvedValueOnce({ ok: true, wyloguj });
    const przejscie = vi.fn();
    const pierwotne = Object.getOwnPropertyDescriptor(window, "location");
    Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, assign: przejscie } });
    const poWylogowaniu = vi.fn();
    render(<Workspace username="Anna" cloudUrl="" route={chat("A")} navigate={vi.fn()} onLoggedOut={poWylogowaniu} />);
    await screen.findByText("Przygotuj ofertę");
    fireEvent.click(screen.getAllByRole("button", { name: /Anna/ })[0]!);
    fireEvent.click(screen.getByRole("menuitem", { name: /Wyloguj/ }));
    return { przejscie, poWylogowaniu, przywroc: () => pierwotne && Object.defineProperty(window, "location", pierwotne) };
  }

  it("po ekranie wylogowania przechodzi pod adres wylogowania w Nexus Home", async () => {
    const { przejscie, poWylogowaniu, przywroc } = await wylogujZMenu("https://danaco-nexus.pl/oauth/end-session?id_token_hint=t");
    try {
      await waitFor(() => expect(przejscie).toHaveBeenCalledWith("https://danaco-nexus.pl/oauth/end-session?id_token_hint=t"), {
        timeout: 4000,
      });
      expect(poWylogowaniu).not.toHaveBeenCalled();
    } finally {
      przywroc();
    }
  });

  it("bez adresu Home (konto próbne) wraca do ekranu logowania Nexusa", async () => {
    const { przejscie, poWylogowaniu, przywroc } = await wylogujZMenu("");
    try {
      await waitFor(() => expect(poWylogowaniu).toHaveBeenCalled(), { timeout: 4000 });
      expect(przejscie).not.toHaveBeenCalled();
    } finally {
      przywroc();
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
