// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/__tests__/editor-file.test.tsx
// Responsibility:   Implements editor-file.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EdytorPliku } from "../editor-file";
import {
  adapterZrodla,
  KonfliktWersji,
  kodujTekst,
  sha256Hex,
  ZajetyProjekt,
  type AdapterZrodla,
  type JezykKodu,
  type RodzajPodgladu,
} from "../sources";

vi.mock("../view-code", async () => (await import("./mocks")).atrapaWidokuKodu());

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const opcje = { silnik: "codemirror" as const, zawijanie: true };
const zrodlo = { rodzaj: "projektKodu" as const, kontekst: "sklep" };

function bajty(tekst: string): ArrayBuffer {
  const b = kodujTekst(tekst);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
}

function adapterAtrapa(zapisz: AdapterZrodla["zapisz"]): AdapterZrodla {
  return {
    pobierz: vi.fn(),
    pobierzFragment: vi.fn(),
    adresSurowy: () => "",
    adresPobrania: () => "",
    zapisz,
  };
}

async function otworz(
  tekst: string,
  zapisz: AdapterZrodla["zapisz"],
  { rodzaj = "tekst" as RodzajPodgladu, jezyk = "tekst" as JezykKodu, nazwa = "a.txt", ...reszta } = {},
) {
  const naZakoncz = vi.fn();
  const naZmiany = vi.fn();
  const naDolaczDoRozmowy = vi.fn();
  render(
    <EdytorPliku
      zrodlo={zrodlo}
      sciezka={nazwa}
      nazwa={nazwa}
      jezyk={jezyk}
      rodzaj={rodzaj}
      dane={bajty(tekst)}
      adapter={adapterAtrapa(zapisz)}
      opcje={opcje}
      naZakoncz={naZakoncz}
      naZmiany={naZmiany}
      naDolaczDoRozmowy={naDolaczDoRozmowy}
      {...reszta}
    />,
  );
  const pole = (await screen.findByTestId("kod")) as HTMLTextAreaElement;
  return { pole, naZakoncz, naZmiany, naDolaczDoRozmowy };
}

const wpisz = (pole: HTMLTextAreaElement, tekst: string) => fireEvent.change(pole, { target: { value: tekst } });

describe("EdytorPliku – zapis", () => {
  it("Ctrl+S zapisuje z If-Match równym SHA-256 wczytanych bajtów", async () => {
    const zapisz = vi.fn().mockResolvedValue({ sha256: "nowy" });
    const { pole } = await otworz("Zażółć gęślą jaźń\n", zapisz);
    wpisz(pole, "Zażółć gęślą jaźń\nnowy wiersz\n");
    fireEvent.keyDown(pole, { key: "s", ctrlKey: true });
    await waitFor(() => expect(zapisz).toHaveBeenCalledTimes(1));
    expect(zapisz).toHaveBeenCalledWith("a.txt", "Zażółć gęślą jaźń\nnowy wiersz\n", await sha256Hex(kodujTekst("Zażółć gęślą jaźń\n")));
    expect(await screen.findByText("Zapisano zmiany.")).toBeTruthy();
  });

  it("Ctrl+S blokuje domyślny zapis strony przez przeglądarkę", async () => {
    const { pole } = await otworz("a", vi.fn().mockResolvedValue({ sha256: "x" }));
    const zdarzenie = new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true, cancelable: true });
    pole.dispatchEvent(zdarzenie);
    expect(zdarzenie.defaultPrevented).toBe(true);
  });

  it("nagłówek If-Match trafia do serwera przez adapter źródła", async () => {
    const wywolania: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        wywolania.push({ url, init });
        return new Response(JSON.stringify({ sha256: "zwrocony", rozmiar: 3 }));
      }),
    );
    const naZapisano = vi.fn();
    render(
      <EdytorPliku zrodlo={zrodlo} sciezka="src/a.py" nazwa="a.py" jezyk="python" rodzaj="tekst" dane={bajty("print(1)\n")} opcje={opcje} naZapisano={naZapisano} />,
    );
    wpisz((await screen.findByTestId("kod")) as HTMLTextAreaElement, "print(2)\n");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    await waitFor(() => expect(naZapisano).toHaveBeenCalledWith("print(2)\n"));
    const naglowki = new Headers(wywolania[0].init.headers);
    expect(naglowki.get("If-Match")).toBe(await sha256Hex(kodujTekst("print(1)\n")));
    expect(wywolania[0].url).toBe("/api/kod/projects/sklep/file?sciezka=src%2Fa.py");
  });

  it("po zapisie kolejny zapis używa skrótu zwróconego przez serwer", async () => {
    const zapisz = vi.fn().mockResolvedValueOnce({ sha256: "sha-2" }).mockResolvedValueOnce({ sha256: "sha-3" });
    const { pole } = await otworz("a", zapisz);
    wpisz(pole, "b");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    await waitFor(() => expect(zapisz).toHaveBeenCalledTimes(1));
    await screen.findByText("Zapisano zmiany.");
    wpisz(pole, "c");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    await waitFor(() => expect(zapisz).toHaveBeenCalledTimes(2));
    expect(zapisz.mock.calls[1][2]).toBe("sha-2");
  });

  it("zachowuje zakończenia wierszy CRLF", async () => {
    const zapisz = vi.fn().mockResolvedValue({ sha256: "x" });
    const { pole } = await otworz("a\r\nb\r\n", zapisz);
    expect(pole.value).toBe("a\nb\n");
    wpisz(pole, "a\nb\nc\n");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    await waitFor(() => expect(zapisz).toHaveBeenCalled());
    expect(zapisz.mock.calls[0][1]).toBe("a\r\nb\r\nc\r\n");
  });

  it("plik nie w UTF-8 i z mieszanymi zakończeniami wierszy nie wchodzi w edycję", async () => {
    render(
      <EdytorPliku zrodlo={zrodlo} sciezka="a" nazwa="a" jezyk="tekst" rodzaj="tekst" dane={new Uint8Array([0xff, 0xfe, 0x41]).buffer} opcje={opcje} adapter={adapterAtrapa(vi.fn())} />,
    );
    expect((await screen.findByRole("alert")).textContent).toContain("nie jest zapisany w UTF-8");
    cleanup();
    render(<EdytorPliku zrodlo={zrodlo} sciezka="a" nazwa="a" jezyk="tekst" rodzaj="tekst" dane={bajty("a\r\nb\nc")} opcje={opcje} adapter={adapterAtrapa(vi.fn())} />);
    expect((await screen.findByRole("alert")).textContent).toContain("mieszane zakończenia");
  });

  it.each<[string, RodzajPodgladu, JezykKodu, string, string]>([
    ["strona.html", "html", "html", "<h1>A</h1>", "<h1>B</h1>"],
    ["opis.md", "markdown", "markdown", "# A", "# B"],
    ["notatki.txt", "tekst", "tekst", "a", "b"],
    ["dane.json", "json", "json", '{"a":1}', '{"a":2}'],
    ["app.py", "tekst", "python", "x = 1", "x = 2"],
    ["konfig.yml", "tekst", "yaml", "a: 1", "a: 2"],
  ])("edytuje i zapisuje plik %s", async (nazwa, rodzaj, jezyk, przed, po) => {
    const zapisz = vi.fn().mockResolvedValue({ sha256: "x" });
    const { pole } = await otworz(przed, zapisz, { rodzaj, jezyk, nazwa });
    wpisz(pole, po);
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    const skrot = await sha256Hex(kodujTekst(przed));
    await waitFor(() => expect(zapisz).toHaveBeenCalledWith(nazwa, po, skrot));
  });

  it("przycisk Zapisz jest nieaktywny bez zmian", async () => {
    await otworz("a", vi.fn());
    expect((screen.getByRole("button", { name: "Zapisz" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("EdytorPliku – znacznik zmian i ostrzeżenia", () => {
  it("pokazuje znacznik „zmieniony” i informuje hosta", async () => {
    const zapisz = vi.fn().mockResolvedValue({ sha256: "x" });
    const { pole, naZmiany } = await otworz("a", zapisz);
    expect(screen.queryByTestId("znacznik-zmian")).toBeNull();
    wpisz(pole, "ab");
    expect(screen.getByTestId("znacznik-zmian").textContent).toBe("zmieniony");
    await waitFor(() => expect(naZmiany).toHaveBeenLastCalledWith(true));
    wpisz(pole, "a");
    expect(screen.queryByTestId("znacznik-zmian")).toBeNull();
  });

  it("beforeunload jest blokowane tylko przy niezapisanych zmianach", async () => {
    const { pole } = await otworz("a", vi.fn());
    const czyste = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(czyste);
    expect(czyste.defaultPrevented).toBe(false);
    wpisz(pole, "b");
    const brudne = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(brudne);
    expect(brudne.defaultPrevented).toBe(true);
  });

  it("zakończenie edycji z niezapisanymi zmianami pyta o decyzję", async () => {
    const { pole, naZakoncz } = await otworz("a", vi.fn().mockResolvedValue({ sha256: "x" }));
    wpisz(pole, "b");
    fireEvent.click(screen.getByRole("button", { name: "Zakończ edycję" }));
    const pytanie = screen.getByRole("alertdialog", { name: "Niezapisane zmiany" });
    expect(naZakoncz).not.toHaveBeenCalled();
    fireEvent.click(within(pytanie).getByRole("button", { name: "Wróć do edycji" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Zakończ edycję" }));
    fireEvent.click(screen.getByRole("button", { name: "Odrzuć zmiany" }));
    expect(naZakoncz).toHaveBeenCalledTimes(1);
  });

  it("„Zapisz i zakończ” zapisuje, a potem wychodzi", async () => {
    const zapisz = vi.fn().mockResolvedValue({ sha256: "x" });
    const { pole, naZakoncz } = await otworz("a", zapisz);
    wpisz(pole, "b");
    fireEvent.click(screen.getByRole("button", { name: "Zakończ edycję" }));
    fireEvent.click(screen.getByRole("button", { name: "Zapisz i zakończ" }));
    await waitFor(() => expect(naZakoncz).toHaveBeenCalledTimes(1));
    expect(zapisz).toHaveBeenCalledTimes(1);
  });

  it("bez zmian kończy edycję od razu", async () => {
    const { naZakoncz } = await otworz("a", vi.fn());
    fireEvent.click(screen.getByRole("button", { name: "Zakończ edycję" }));
    expect(naZakoncz).toHaveBeenCalledTimes(1);
  });
});

describe("EdytorPliku – JSON", () => {
  it("zapis z błędem składni jest zablokowany, ale można go świadomie obejść", async () => {
    const zapisz = vi.fn().mockResolvedValue({ sha256: "x" });
    const { pole } = await otworz('{"a": 1}', zapisz, { rodzaj: "json", jezyk: "json", nazwa: "a.json" });
    wpisz(pole, '{"a": ,}');
    fireEvent.keyDown(pole, { key: "s", ctrlKey: true });
    const pytanie = await screen.findByRole("alertdialog", { name: "Zapis pliku z błędem składni" });
    expect(zapisz).not.toHaveBeenCalled();
    expect(screen.getByText(/Błąd składni JSON w wierszu 1, kolumnie 7/)).toBeTruthy();
    fireEvent.click(within(pytanie).getByRole("button", { name: "Zapisz mimo błędu" }));
    await waitFor(() => expect(zapisz).toHaveBeenCalledWith("a.json", '{"a": ,}', expect.any(String)));
  });

  it("poprawny JSON zapisuje się bez pytania", async () => {
    const zapisz = vi.fn().mockResolvedValue({ sha256: "x" });
    const { pole } = await otworz("{}", zapisz, { rodzaj: "json", jezyk: "json", nazwa: "a.json" });
    wpisz(pole, '{"a":2}');
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    await waitFor(() => expect(zapisz).toHaveBeenCalled());
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});

describe("EdytorPliku – konflikt 412 i 409", () => {
  const konflikt = () => new KonfliktWersji("a\nwersja serwera\nc\n", "sha-serwera");

  it("412 pokazuje widok różnic z wersją serwera i moją", async () => {
    const zapisz = vi.fn().mockRejectedValue(konflikt());
    const { pole } = await otworz("a\nstara\nc\n", zapisz);
    wpisz(pole, "a\nmoja wersja\nc\n");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    const widok = await screen.findByRole("region", { name: "Plik zmieniono na serwerze" });
    expect(within(widok).getByText("wersja serwera").closest("tr")?.dataset.rodzaj).toBe("usuniete");
    expect(within(widok).getByText("moja wersja").closest("tr")?.dataset.rodzaj).toBe("dopisane");
    expect(within(widok).getByText(/Wersja na serwerze – usunięte wiersze: 1/)).toBeTruthy();
    expect(within(widok).getByRole("button", { name: "Zachowaj moją wersję" })).toBeTruthy();
    // podczas konfliktu zwykły zapis jest wyłączony
    expect((screen.getByRole("button", { name: "Zapisz" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("„Zachowaj moją” nadpisuje z nowym If-Match (skrót wersji serwera)", async () => {
    const zapisz = vi.fn().mockRejectedValueOnce(konflikt()).mockResolvedValueOnce({ sha256: "sha-koncowy" });
    const { pole } = await otworz("a\nstara\nc\n", zapisz);
    wpisz(pole, "a\nmoja wersja\nc\n");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    fireEvent.click(await screen.findByRole("button", { name: "Zachowaj moją wersję" }));
    await waitFor(() => expect(zapisz).toHaveBeenCalledTimes(2));
    expect(zapisz.mock.calls[1]).toEqual(["a.txt", "a\nmoja wersja\nc\n", "sha-serwera"]);
    await screen.findByText("Zapisano zmiany.");
    expect(screen.queryByRole("region", { name: "Plik zmieniono na serwerze" })).toBeNull();
  });

  it("kolejny konflikt przy nadpisywaniu pokazuje widok ponownie", async () => {
    const zapisz = vi.fn().mockRejectedValueOnce(konflikt()).mockRejectedValueOnce(new KonfliktWersji("jeszcze nowsza", "sha-3"));
    const { pole } = await otworz("a", zapisz);
    wpisz(pole, "b");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    fireEvent.click(await screen.findByRole("button", { name: "Zachowaj moją wersję" }));
    await waitFor(() => expect(zapisz).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("jeszcze nowsza")).toBeTruthy();
  });

  it("„Weź wersję z serwera” zastępuje treść i czyści znacznik zmian", async () => {
    const zapisz = vi.fn().mockRejectedValue(konflikt());
    const { pole } = await otworz("a\nstara\nc\n", zapisz);
    wpisz(pole, "moje");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    fireEvent.click(await screen.findByRole("button", { name: "Weź wersję z serwera" }));
    expect((screen.getByTestId("kod") as HTMLTextAreaElement).value).toBe("a\nwersja serwera\nc\n");
    expect(screen.queryByTestId("znacznik-zmian")).toBeNull();
  });

  it("„Scal ręcznie” wstawia znaczniki i blokuje zapis, dopóki nie znikną", async () => {
    const zapisz = vi.fn().mockRejectedValueOnce(konflikt()).mockResolvedValueOnce({ sha256: "x" });
    const { pole } = await otworz("a\nstara\nc\n", zapisz);
    wpisz(pole, "a\nmoja wersja\nc\n");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    fireEvent.click(await screen.findByRole("button", { name: "Scal ręcznie" }));
    const scalony = (screen.getByTestId("kod") as HTMLTextAreaElement).value;
    expect(scalony).toContain("<<<<<<< Twoja wersja\nmoja wersja\n=======\nwersja serwera\n>>>>>>> Wersja na serwerze");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect((await screen.findByRole("alert")).textContent).toContain("znaczniki konfliktu");
    expect(zapisz).toHaveBeenCalledTimes(1);
    wpisz(pole, "a\nmoja wersja i serwerowa\nc\n");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    await waitFor(() => expect(zapisz).toHaveBeenCalledTimes(2));
    expect(zapisz.mock.calls[1][2]).toBe("sha-serwera");
  });

  it("„Wróć do edycji” zamyka widok różnic bez zapisu", async () => {
    const zapisz = vi.fn().mockRejectedValue(konflikt());
    const { pole } = await otworz("a", zapisz);
    wpisz(pole, "b");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    fireEvent.click(await screen.findByRole("button", { name: "Wróć do edycji" }));
    expect(screen.queryByRole("region", { name: "Plik zmieniono na serwerze" })).toBeNull();
    expect((screen.getByTestId("kod") as HTMLTextAreaElement).value).toBe("b");
  });

  it("z widoku różnic można dołączyć zaznaczony fragment do rozmowy", async () => {
    const zapisz = vi.fn().mockRejectedValue(konflikt());
    const { pole, naDolaczDoRozmowy } = await otworz("a\nstara\nc\n", zapisz);
    wpisz(pole, "a\nmoja wersja\nc\n");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    const widok = await screen.findByRole("region", { name: "Plik zmieniono na serwerze" });
    fireEvent.click(within(within(widok).getByText("moja wersja").closest("tr")!).getByRole("checkbox"));
    fireEvent.click(within(widok).getByRole("button", { name: "Dołącz do rozmowy" }));
    expect(naDolaczDoRozmowy).toHaveBeenCalledWith(expect.stringContaining("+ moja wersja"), zrodlo);
  });

  it("409 pokazuje komunikat o pracy agenta i pozwala ponowić zapis", async () => {
    const zapisz = vi.fn().mockRejectedValueOnce(new ZajetyProjekt()).mockResolvedValueOnce({ sha256: "x" });
    const { pole } = await otworz("a", zapisz);
    wpisz(pole, "b");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect((await screen.findByRole("alert")).textContent).toBe("W projekcie trwa praca agenta – zapis po jej zakończeniu.");
    expect(screen.queryByRole("region", { name: "Plik zmieniono na serwerze" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    await waitFor(() => expect(zapisz).toHaveBeenCalledTimes(2));
  });

  it("przez prawdziwy adapter: 412 z JSON serwera prowadzi do widoku różnic", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ wersja_serwera: "inna treść\n", sha256: "abc" }), { status: 412 })),
    );
    render(<EdytorPliku zrodlo={zrodlo} sciezka="a.txt" nazwa="a.txt" jezyk="tekst" rodzaj="tekst" dane={bajty("oryginał\n")} opcje={opcje} adapter={adapterZrodla(zrodlo)} />);
    wpisz((await screen.findByTestId("kod")) as HTMLTextAreaElement, "moja\n");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(await screen.findByRole("region", { name: "Plik zmieniono na serwerze" })).toBeTruthy();
    expect(screen.getByText("inna treść")).toBeTruthy();
  });

  it("błąd sieci daje komunikat po polsku, a zmiany zostają", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    render(<EdytorPliku zrodlo={zrodlo} sciezka="a.txt" nazwa="a.txt" jezyk="tekst" rodzaj="tekst" dane={bajty("x")} opcje={opcje} adapter={adapterZrodla(zrodlo)} />);
    const pole = (await screen.findByTestId("kod")) as HTMLTextAreaElement;
    wpisz(pole, "y");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Brak połączenia z serwerem");
    expect(pole.value).toBe("y");
    expect(screen.getByTestId("znacznik-zmian")).toBeTruthy();
  });
});

describe("EdytorPliku – podgląd na żywo", () => {
  it("dla Markdown pokazuje odświeżany dokument obok edytora", async () => {
    const { pole } = await otworz("# Tytuł", vi.fn(), { rodzaj: "markdown", jezyk: "markdown", nazwa: "a.md" });
    fireEvent.click(screen.getByRole("button", { name: "Podgląd na żywo" }));
    expect(document.querySelector(".markdown h1")?.textContent).toBe("Tytuł");
    wpisz(pole, "# Inny");
    await waitFor(() => expect(document.querySelector(".markdown h1")?.textContent).toBe("Inny"));
  });

  it("dla HTML podgląd jest w izolowanej ramce z meta CSP", async () => {
    await otworz("<h1>x</h1>", vi.fn(), { rodzaj: "html", jezyk: "html", nazwa: "a.html" });
    fireEvent.click(screen.getByRole("button", { name: "Podgląd na żywo" }));
    const ramka = screen.getByTitle("Podgląd strony a.html");
    expect(ramka.getAttribute("sandbox")).not.toContain("allow-same-origin");
    expect(ramka.getAttribute("srcdoc")).toContain("Content-Security-Policy");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
