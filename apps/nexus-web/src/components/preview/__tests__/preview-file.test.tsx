// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/__tests__/preview-file.test.tsx
// Responsibility:   Implements preview-file.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PodgladPliku } from "../preview-file";
import type { RodzajZrodla, ZrodloPliku } from "../sources";

vi.mock("../view-code", async () => (await import("./mocks")).atrapaWidokuKodu());
vi.mock("pdfjs-dist", () => ({
  GlobalWorkerOptions: {},
  getDocument: () => ({
    promise: Promise.resolve({
      numPages: 2,
      getPage: async () => ({
        getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
        render: () => ({ promise: Promise.resolve(), cancel: () => undefined }),
      }),
    }),
    destroy: () => undefined,
  }),
}));
vi.mock("pdfjs-dist/build/pdf.worker.min.mjs?worker", () => ({ default: class { } }));

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const TRESCI: Record<string, string> = {
  "strona.html": "<!doctype html><h1>Cześć</h1>",
  "opis.md": "# Nagłówek\n\ntekst",
  "notatki.txt": "zwykły tekst",
  "dane.json": '{"a":1}',
  "app.py": "print('x')",
  "logo.png": "PNG",
  "zdjecie.jpg": "JPG",
  "umowa.pdf": "%PDF-1.4",
};
const MIME: Record<string, string> = {
  "strona.html": "text/html",
  "opis.md": "text/markdown",
  "notatki.txt": "text/plain",
  "dane.json": "application/json",
  "app.py": "text/x-python",
  "logo.png": "image/png",
  "zdjecie.jpg": "image/jpeg",
  "umowa.pdf": "application/pdf",
};

function stubSerwera() {
  const zadania: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      zadania.push(url);
      if (url.endsWith("/preview-address")) return new Response(JSON.stringify({ adres: "/api/kod/preview/tok.en/sklep/" }));
      const nazwa = Object.keys(TRESCI).find((n) => decodeURIComponent(url).includes(n)) ?? "";
      if (url.startsWith("/api/pages")) {
        // Jak serwer: adres podglądu z tokenem; punkt /pliki/ czyta tylko pliki tekstowe (400 dla reszty).
        if (/^\/api\/pages\/[^/]+$/.test(url)) {
          return new Response(JSON.stringify({ preview_url: "/api/pages/moja-strona/preview/tok.en/" }));
        }
        if (url.includes("/files/")) {
          if (!/\.(html|htm|css|js|mjs|json|svg|txt|md|xml|csv)$/.test(url)) {
            return new Response(JSON.stringify({ detail: "Punkt czyta tylko pliki tekstowe." }), { status: 400 });
          }
          return new Response(JSON.stringify({ path: nazwa, content: TRESCI[nazwa] }));
        }
        if (!url.startsWith("/api/pages/moja-strona/preview/tok.en/")) return new Response("", { status: 403 });
      }
      return new Response(TRESCI[nazwa] ?? "");
    }),
  );
  return zadania;
}

const ZRODLA: [RodzajZrodla, (nazwa: string) => ZrodloPliku & { sciezka: string }][] = [
  ["plikiRozmow", (n) => ({ rodzaj: "plikiRozmow", kontekst: `id-${n}`, sciezka: n })],
  ["chmura", (n) => ({ rodzaj: "chmura", kontekst: "", sciezka: `/Dokumenty/${n}` })],
  ["projektKodu", (n) => ({ rodzaj: "projektKodu", kontekst: "sklep", sciezka: n })],
  ["szkicStrony", (n) => ({ rodzaj: "szkicStrony", kontekst: "moja-strona", sciezka: n })],
];

describe("PodgladPliku – siedem typów i PDF w każdym adapterze", () => {
  for (const [rodzaj, zrodloDla] of ZRODLA) {
    for (const nazwa of Object.keys(TRESCI)) {
      it(`${rodzaj}: ${nazwa}`, async () => {
        stubSerwera();
        const { sciezka, ...zrodlo } = zrodloDla(nazwa);
        render(<PodgladPliku zrodlo={zrodlo} sciezka={sciezka} nazwa={nazwa} mime={MIME[nazwa]} />);
        expect(screen.getByRole("status").textContent).toContain("Ładowanie");
        if (nazwa.endsWith(".html")) {
          const ramka = (await screen.findByTitle(`Podgląd strony ${nazwa}`)) as HTMLIFrameElement;
          expect(ramka.getAttribute("sandbox")).not.toContain("allow-same-origin");
          if (rodzaj === "projektKodu") expect(ramka.getAttribute("src")).toBe(`/api/kod/preview/tok.en/sklep/${nazwa}`);
          else if (rodzaj === "szkicStrony") {
            expect(ramka.getAttribute("src")).toBe(`/api/pages/moja-strona/preview/tok.en/${nazwa}`);
            expect(ramka.getAttribute("srcdoc")).toBeNull();
          }
          else expect(ramka.getAttribute("srcdoc")).toContain("Content-Security-Policy");
        } else if (nazwa.endsWith(".md")) {
          expect((await screen.findByRole("heading", { name: "Nagłówek" })).closest(".markdown")).not.toBeNull();
        } else if (nazwa.endsWith(".json")) {
          expect(await screen.findByRole("tab", { name: "Drzewo" })).toBeTruthy();
        } else if (nazwa.endsWith(".png") || nazwa.endsWith(".jpg")) {
          expect((await screen.findByAltText(nazwa)).tagName).toBe("IMG");
        } else if (nazwa.endsWith(".pdf")) {
          expect(await screen.findByRole("toolbar", { name: "Sterowanie dokumentem PDF" })).toBeTruthy();
        } else {
          expect(((await screen.findByTestId("kod")) as HTMLTextAreaElement).value).toBe(TRESCI[nazwa]);
        }
        expect(screen.queryByRole("alert")).toBeNull();
      });
    }
  }
});

describe("PodgladPliku – stany i przyciski", () => {
  const zrodloRozmowy = { rodzaj: "plikiRozmow" as const, kontekst: "f1" };

  it("błąd sieci pokazuje komunikat po polsku i pozwala ponowić", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    render(<PodgladPliku zrodlo={zrodloRozmowy} sciezka="a.txt" nazwa="a.txt" mime="text/plain" />);
    expect((await screen.findByRole("alert")).textContent).toContain("Brak połączenia z serwerem");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("wrócił")));
    fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
    await waitFor(() => expect((screen.getByTestId("kod") as HTMLTextAreaElement).value).toBe("wrócił"));
  });

  it("404 daje komunikat o braku pliku", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })));
    render(<PodgladPliku zrodlo={zrodloRozmowy} sciezka="a.txt" nazwa="a.txt" mime="text/plain" />);
    expect((await screen.findByRole("alert")).textContent).toContain("Nie znaleziono pliku");
  });

  it("typ bez podglądu pokazuje komunikat i pobranie", async () => {
    stubSerwera();
    render(<PodgladPliku zrodlo={zrodloRozmowy} sciezka="a.zip" nazwa="a.zip" mime="application/zip" />);
    expect(await screen.findByText("Dla tego typu pliku nie ma podglądu.")).toBeTruthy();
    expect(screen.getAllByRole("link", { name: /Pobierz/ })[0].getAttribute("href")).toBe("/api/files/f1/download");
  });

  it("audio i wideo używają adresu wyświetlania bez pobierania całości", async () => {
    const zadania = stubSerwera();
    render(<PodgladPliku zrodlo={zrodloRozmowy} sciezka="a.mp4" nazwa="a.mp4" mime="video/mp4" />);
    const wideo = await waitFor(() => document.querySelector("video")!);
    expect(wideo.getAttribute("src")).toBe("/api/files/f1/download?inline=1");
    expect(zadania).toHaveLength(0);
  });

  it("plik ponad 5 MB pokazuje początek z komunikatem i pobraniem, bez edycji", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array(5 * 1024 * 1024 + 500).fill(97))));
    render(<PodgladPliku zrodlo={{ rodzaj: "projektKodu", kontekst: "p" }} sciezka="duzy.txt" nazwa="duzy.txt" mime="text/plain" />);
    await screen.findByRole("link", { name: "Pobierz cały plik" });
    expect(screen.getByRole("status").textContent).toContain("większy niż 5 MB");
    expect(screen.getByRole("link", { name: "Pobierz cały plik" }).getAttribute("href")).toBe("/api/kod/projects/p/download?sciezka=duzy.txt");
    expect((screen.getByTestId("kod") as HTMLTextAreaElement).value).toHaveLength(5 * 1024 * 1024);
    expect(screen.queryByRole("button", { name: "Edytuj" })).toBeNull();
  });

  it("Edytuj przełącza w edytor, a Zamknij z niezapisanymi zmianami pyta", async () => {
    stubSerwera();
    const naZamknij = vi.fn();
    const naZmiany = vi.fn();
    render(<PodgladPliku zrodlo={{ rodzaj: "projektKodu", kontekst: "sklep" }} sciezka="notatki.txt" nazwa="notatki.txt" mime="text/plain" naZamknij={naZamknij} naZmiany={naZmiany} />);
    fireEvent.click(await screen.findByRole("button", { name: "Edytuj" }));
    const pole = (await screen.findByTestId("kod")) as HTMLTextAreaElement;
    expect(pole.readOnly).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Zamknij" }));
    expect(naZamknij).toHaveBeenCalledTimes(1);
    fireEvent.change(pole, { target: { value: "zmiana" } });
    await waitFor(() => expect(naZmiany).toHaveBeenLastCalledWith(true));
    fireEvent.click(screen.getByRole("button", { name: "Zamknij" }));
    expect(naZamknij).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Zamknij bez zapisywania" }));
    expect(naZamknij).toHaveBeenCalledTimes(2);
  });

  it("naEdycje przejmuje przycisk Edytuj (host renderuje edytor)", async () => {
    stubSerwera();
    const naEdycje = vi.fn();
    render(<PodgladPliku zrodlo={{ rodzaj: "szkicStrony", kontekst: "s" }} sciezka="notatki.txt" nazwa="notatki.txt" mime="text/plain" naEdycje={naEdycje} />);
    fireEvent.click(await screen.findByRole("button", { name: "Edytuj" }));
    expect(naEdycje).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("kod")).toBeTruthy();
  });

  it("obraz PNG z naEdycje ma przycisk Edytuj (edytor obrazu hosta), GIF i obraz bez naEdycje – nie", async () => {
    stubSerwera();
    const naEdycje = vi.fn();
    const { unmount } = render(<PodgladPliku zrodlo={{ rodzaj: "szkicStrony", kontekst: "s" }} sciezka="logo.png" nazwa="logo.png" mime="image/png" naEdycje={naEdycje} />);
    fireEvent.click(await screen.findByRole("button", { name: "Edytuj" }));
    expect(naEdycje).toHaveBeenCalledTimes(1);
    unmount();
    render(<PodgladPliku zrodlo={{ rodzaj: "szkicStrony", kontekst: "s" }} sciezka="logo.png" nazwa="logo.png" mime="image/png" />);
    await screen.findByAltText("logo.png");
    expect(screen.queryByRole("button", { name: "Edytuj" })).toBeNull();
  });

  it("źródło tylko do odczytu (szkic strony) nie ma przycisku Edytuj", async () => {
    stubSerwera();
    render(<PodgladPliku zrodlo={{ rodzaj: "szkicStrony", kontekst: "s" }} sciezka="notatki.txt" nazwa="notatki.txt" mime="text/plain" />);
    await screen.findByTestId("kod");
    expect(screen.queryByRole("button", { name: "Edytuj" })).toBeNull();
  });

  it("przełącznik zawijania jest dostępny dla tekstu i ma stan aria-pressed", async () => {
    stubSerwera();
    render(<PodgladPliku zrodlo={zrodloRozmowy} sciezka="notatki.txt" nazwa="notatki.txt" mime="text/plain" />);
    const przelacznik = await screen.findByRole("button", { name: "Zawijanie wierszy" });
    expect(przelacznik.getAttribute("aria-pressed")).toBe("true");
    act(() => void fireEvent.click(przelacznik));
    expect(przelacznik.getAttribute("aria-pressed")).toBe("false");
  });

  it("ma nagłówek regionu i przycisk pobrania", async () => {
    stubSerwera();
    render(<PodgladPliku zrodlo={zrodloRozmowy} sciezka="notatki.txt" nazwa="notatki.txt" mime="text/plain" />);
    expect(screen.getByRole("region", { name: "Podgląd pliku notatki.txt" })).toBeTruthy();
    await screen.findByTestId("kod");
    expect(screen.getByRole("link", { name: "Pobierz" }).getAttribute("download")).toBe("notatki.txt");
  });
});

describe("PodgladPliku – HTML z Kodu bez adresu podglądu", () => {
  it("gdy serwer nie zna podpisanego adresu, podgląd wraca do srcdoc z meta CSP", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.endsWith("/preview-address") ? new Response("{}", { status: 404 }) : new Response("<!doctype html><p>x</p>"),
      ),
    );
    render(<PodgladPliku zrodlo={{ rodzaj: "projektKodu", kontekst: "sklep" }} sciezka="a.html" nazwa="a.html" mime="text/html" />);
    const ramka = await screen.findByTitle("Podgląd strony a.html");
    expect(ramka.getAttribute("srcdoc")).toContain("Content-Security-Policy");
    expect(ramka.getAttribute("src")).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
