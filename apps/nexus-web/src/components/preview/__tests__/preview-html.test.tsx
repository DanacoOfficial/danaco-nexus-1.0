// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/__tests__/preview-html.test.tsx
// Responsibility:   Implements preview-html.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CSP_PODGLADU, dokumentZCsp, PodgladHtml } from "../preview-html";

vi.mock("../view-code", async () => (await import("./mocks")).atrapaWidokuKodu());
afterEach(cleanup);

const opcje = { silnik: "codemirror" as const, zawijanie: true };

describe("dokumentZCsp", () => {
  it("wstawia meta CSP po doctype (bez trybu zgodności)", () => {
    const wynik = dokumentZCsp("<!DOCTYPE html><html><head></head><body>x</body></html>");
    expect(wynik.startsWith("<!DOCTYPE html><meta http-equiv=\"Content-Security-Policy\"")).toBe(true);
    expect(wynik).toContain(CSP_PODGLADU);
  });

  it("bez doctype wstawia na samym początku", () => {
    expect(dokumentZCsp("<p>a</p>")).toMatch(/^<meta http-equiv="Content-Security-Policy"/);
  });

  it("nie zależy od znaczników w komentarzach", () => {
    const wynik = dokumentZCsp("<!-- <head> --><!doctype html><body></body>");
    expect(wynik.indexOf("Content-Security-Policy")).toBeLessThan(wynik.indexOf("<body>"));
    expect(wynik.indexOf("<!doctype html>")).toBeLessThan(wynik.indexOf("Content-Security-Policy"));
  });
});

describe("PodgladHtml", () => {
  it("ramka ma sandbox bez allow-same-origin i tytuł", () => {
    render(<PodgladHtml tekst="<h1>Cześć</h1>" nazwa="index.html" opcje={opcje} />);
    const ramka = screen.getByTitle("Podgląd strony index.html") as HTMLIFrameElement;
    const sandbox = ramka.getAttribute("sandbox") ?? "";
    expect(sandbox.split(" ").sort()).toEqual(["allow-forms", "allow-scripts"]);
    expect(sandbox).not.toContain("allow-same-origin");
  });

  it("bez adresu serwera używa srcdoc z meta CSP", () => {
    render(<PodgladHtml tekst="<!doctype html><h1>Cześć</h1>" nazwa="index.html" opcje={opcje} />);
    const ramka = screen.getByTitle("Podgląd strony index.html");
    expect(ramka.getAttribute("srcdoc")).toContain('http-equiv="Content-Security-Policy"');
    expect(ramka.getAttribute("srcdoc")).toContain("<h1>Cześć</h1>");
    expect(ramka.getAttribute("src")).toBeNull();
  });

  it("z adresem serwera używa src (bez srcdoc)", () => {
    render(<PodgladHtml tekst="x" nazwa="index.html" adres="/api/kod/projects/p/preview/index.html" opcje={opcje} />);
    const ramka = screen.getByTitle("Podgląd strony index.html");
    expect(ramka.getAttribute("src")).toBe("/api/kod/projects/p/preview/index.html");
    expect(ramka.getAttribute("srcdoc")).toBeNull();
    expect(ramka.getAttribute("sandbox")).not.toContain("allow-same-origin");
  });

  it("źródło w drugiej karcie i widok obok siebie", () => {
    render(<PodgladHtml tekst="<h1>A</h1>" nazwa="index.html" opcje={opcje} />);
    fireEvent.click(screen.getByRole("tab", { name: "Źródło" }));
    expect((screen.getByTestId("kod") as HTMLTextAreaElement).value).toBe("<h1>A</h1>");
    fireEvent.click(screen.getByRole("tab", { name: "Obok siebie" }));
    expect(screen.getByTestId("kod")).toBeTruthy();
    expect(screen.getByTitle("Podgląd strony index.html")).toBeTruthy();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
