// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview-www/preview-www.test.tsx
// Responsibility:   Implements preview-www.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { dokumentZNarzedziami } from "./channel-frames";
import { PodgladWww, sciezkaWKorzeniu } from "./preview-www";

afterEach(cleanup);
const KORZEN = "/api/strony/pracownia/podglad/tok/";

function wiadomosc(zrodlo: MessageEventSource | null, dane: object) {
  act(() => {
    window.dispatchEvent(new MessageEvent("message", { data: { ns: "nexus-inspekcja", v: 1, ...dane }, source: zrodlo }));
  });
}

describe("PodgladWww", () => {
  it("ramka ma sandbox bez allow-same-origin i adres z narzędziami", () => {
    render(<PodgladWww tytul="Podgląd" korzen={KORZEN} sciezka="index.html" />);
    const ramka = screen.getByTitle("Podgląd") as HTMLIFrameElement;
    expect(ramka.getAttribute("sandbox")).toBe("allow-scripts allow-forms");
    expect(ramka.getAttribute("sandbox")).not.toContain("allow-same-origin");
    expect(ramka.getAttribute("src")).toBe(`${KORZEN}index.html?narzedzia=1`);
  });

  it("ignoruje postMessage spoza ramki i przyjmuje z ramki", async () => {
    render(<PodgladWww tytul="Podgląd" korzen={KORZEN} />);
    const ramka = screen.getByTitle("Podgląd") as HTMLIFrameElement;
    const wpis = { poziom: "error", tekst: "Uncaught Error: obcy", czas: 1 };
    const obca = document.createElement("iframe");
    document.body.appendChild(obca);
    wiadomosc(obca.contentWindow, { typ: "konsola", wpis });
    wiadomosc(window, { typ: "konsola", wpis });
    wiadomosc(null, { typ: "konsola", wpis });
    fireEvent.click(await screen.findByRole("tab", { name: /Konsola/ }));
    expect(screen.queryByText("Uncaught Error: obcy")).toBeNull();
    wiadomosc(ramka.contentWindow, { typ: "konsola", wpis: { ...wpis, tekst: "Uncaught Error: swój", zrodlo: "app.js", wiersz: 3 } });
    expect(screen.getByText("Uncaught Error: swój")).toBeTruthy();
    expect(screen.getByText("app.js:3")).toBeTruthy();
  });

  it("ignoruje komunikat o obcej wersji protokołu", async () => {
    render(<PodgladWww tytul="Podgląd" korzen={KORZEN} />);
    const ramka = screen.getByTitle("Podgląd") as HTMLIFrameElement;
    fireEvent.click(await screen.findByRole("tab", { name: /Konsola/ }));
    act(() => {
      window.dispatchEvent(
        new MessageEvent("message", {
          data: { ns: "nexus-inspekcja", v: 2, typ: "konsola", wpis: { poziom: "error", tekst: "wersja 2", czas: 1 } },
          source: ramka.contentWindow,
        }),
      );
    });
    expect(screen.queryByText("wersja 2")).toBeNull();
  });

  it("pasek adresu: przejście w obrębie projektu, wstecz i dalej; odrzuca adresy spoza projektu", () => {
    render(<PodgladWww tytul="Podgląd" korzen={KORZEN} />);
    const pole = screen.getByLabelText("Adres w obrębie projektu") as HTMLInputElement;
    fireEvent.change(pole, { target: { value: "cennik/index.html" } });
    fireEvent.submit(pole.closest("form")!);
    expect(screen.getByTitle("Podgląd").getAttribute("src")).toBe(`${KORZEN}cennik/index.html?narzedzia=1`);
    fireEvent.click(screen.getByRole("button", { name: "Wstecz" }));
    expect(screen.getByTitle("Podgląd").getAttribute("src")).toBe(`${KORZEN}index.html?narzedzia=1`);
    fireEvent.click(screen.getByRole("button", { name: "Dalej" }));
    expect(screen.getByTitle("Podgląd").getAttribute("src")).toContain("cennik/index.html");

    fireEvent.change(pole, { target: { value: "https://obca.example/" } });
    fireEvent.submit(pole.closest("form")!);
    expect(screen.getByRole("alert").textContent).toContain("w obrębie");
    expect(screen.getByTitle("Podgląd").getAttribute("src")).toContain("cennik/index.html");
  });

  it("Odśwież ładuje stronę otwartą odsyłaczem w ramce, nie ostatni wpisany adres", () => {
    render(<PodgladWww tytul="Podgląd" korzen={KORZEN} />);
    const ramka = screen.getByTitle("Podgląd") as HTMLIFrameElement;
    wiadomosc(ramka.contentWindow, { typ: "gotowe", adres: `${window.location.origin}${KORZEN}contact.html?narzedzia=1` });
    fireEvent.click(screen.getByRole("button", { name: "Odśwież" }));
    expect(screen.getByTitle("Podgląd").getAttribute("src")).toBe(`${KORZEN}contact.html?narzedzia=1`);
  });

  it("przełącza szerokości urządzeń i szerokość własną", () => {
    render(<PodgladWww tytul="Podgląd" korzen={KORZEN} />);
    const kontener = () => screen.getByTitle("Podgląd").parentElement as HTMLElement;
    expect(kontener().style.width).toBe("100%");
    fireEvent.click(screen.getByRole("radio", { name: "Telefon" }));
    expect(kontener().style.width).toBe("390px");
    fireEvent.click(screen.getByRole("radio", { name: "Tablet" }));
    expect(kontener().style.width).toBe("820px");
    fireEvent.change(screen.getByLabelText("Szerokość własna"), { target: { value: "500" } });
    expect(kontener().style.width).toBe("500px");
  });

  it("srcdoc: dokument dostaje politykę treści i skrypt narzędzi", () => {
    render(<PodgladWww tytul="Wynik" srcdoc="<html><head></head><body>x</body></html>" />);
    const ramka = screen.getByTitle("Wynik") as HTMLIFrameElement;
    expect(ramka.getAttribute("sandbox")).toBe("allow-scripts allow-forms");
    const doc = ramka.getAttribute("srcdoc") ?? "";
    expect(doc).toContain("Content-Security-Policy");
    expect(doc).toContain("/preview/tools.js");
  });
});

describe("sciezkaWKorzeniu", () => {
  it("normalizuje i odrzuca ucieczki z projektu", () => {
    expect(sciezkaWKorzeniu(`${KORZEN}a/b.html`, KORZEN)).toBe("a/b.html");
    expect(sciezkaWKorzeniu("/a.html", KORZEN)).toBe("a.html");
    expect(sciezkaWKorzeniu("../tajne", KORZEN)).toBeNull();
    expect(sciezkaWKorzeniu("a/../../b", KORZEN)).toBeNull();
    expect(sciezkaWKorzeniu("javascript:alert(1)", KORZEN)).toBeNull();
    expect(sciezkaWKorzeniu("//obca.example/x", KORZEN)).toBeNull();
  });
});

describe("dokumentZNarzedziami", () => {
  it("wstawia wstawkę na początek head, a bez head – przed treścią", () => {
    expect(dokumentZNarzedziami("<head><title>x</title></head>", "http://a")).toMatch(/^<head><meta [^>]+><script src="http:\/\/a\/preview\/tools.js">/);
    expect(dokumentZNarzedziami("<p>x</p>", "http://a")).toMatch(/^<meta/);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
