// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/mobile.test.tsx
// Responsibility:   Implements mobile.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Wersja mobilna: nawigacja strony produktu i pusty ekran rozmowy na telefonie.
//
// Pasek strony chował wszystkie odsyłacze poniżej `lg`, a „Zaloguj się” poniżej `sm` —
// na telefonie zostawał sam przycisk instalacji i do cennika czy logowania trzeba było
// przewinąć całą stronę do stopki. Pusty ekran rozmowy stawiał z kolei osiem kafli
// w jednej kolumnie, czyli półtora ekranu przewijania przed polem wiadomości.

import { afterEach, describe, expect, it } from "vitest";
import sidebarSource from "../components/sidebar.tsx?raw";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MenuMobilne } from "../landing/landing";
import { SEKCJE_NAWIGACJI } from "../landing/sections";
import { EkranWylogowania } from "../shell/screen-logout";

afterEach(cleanup);

describe("menu strony produktu na telefonie", () => {
  it("jest zwinięte, dopóki nikt go nie otworzy", () => {
    render(<MenuMobilne aktywna="funkcje" />);
    const przycisk = screen.getByRole("button", { name: "Otwórz menu" });
    expect(przycisk.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("link", { name: "Cennik" })).toBeNull();
  });

  it("po otwarciu podaje wszystkie sekcje paska oraz logowanie i zakładanie konta", () => {
    render(<MenuMobilne aktywna="funkcje" />);
    fireEvent.click(screen.getByRole("button", { name: "Otwórz menu" }));
    for (const { etykieta } of SEKCJE_NAWIGACJI) {
      expect(screen.getByRole("link", { name: etykieta })).toBeTruthy();
    }
    expect(screen.getByRole("link", { name: "Zaloguj się" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Załóż konto" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /bez rejestracji/i })).toBeNull();
  });

  it("zaznacza sekcję, na której stoi strona", () => {
    render(<MenuMobilne aktywna="cennik" />);
    fireEvent.click(screen.getByRole("button", { name: "Otwórz menu" }));
    const cennik = screen.getByRole("link", { name: "Cennik" });
    expect(cennik.getAttribute("aria-current")).toBe("true");
  });

  it("zamyka się po wybraniu pozycji i po klawiszu Escape", () => {
    render(<MenuMobilne aktywna="funkcje" />);
    fireEvent.click(screen.getByRole("button", { name: "Otwórz menu" }));
    fireEvent.click(screen.getByRole("link", { name: "Cennik" }));
    expect(screen.queryByRole("link", { name: "Cennik" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Otwórz menu" }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("link", { name: "Cennik" })).toBeNull();
  });

  it("znika na dużym ekranie, gdzie pasek pokazuje odsyłacze wprost", () => {
    const { container } = render(<MenuMobilne aktywna="funkcje" />);
    expect(String(container.firstElementChild?.className)).toContain("lg:hidden");
  });
});

describe("ekran wylogowania", () => {
  it("melduje wylogowywanie i pokazuje ujęcie zamknięcia sesji", () => {
    const { container } = render(<EkranWylogowania onKoniec={() => undefined} />);
    expect(screen.getByRole("status", { name: "Wylogowywanie" })).toBeTruthy();
    expect(container.querySelector("video")).toBeTruthy();
  });

  it("przechodzi dalej po zakończeniu ujęcia", () => {
    let gotowe = false;
    const { container } = render(<EkranWylogowania onKoniec={() => (gotowe = true)} />);
    fireEvent.ended(container.querySelector("video")!);
    expect(gotowe).toBe(true);
  });

  it("nie zatrzymuje wyjścia, gdy nagranie się nie wczyta", () => {
    let gotowe = false;
    const { container } = render(<EkranWylogowania onKoniec={() => (gotowe = true)} />);
    fireEvent.error(container.querySelector("video")!);
    expect(gotowe).toBe(true);
  });
});

describe("nagrania na stronie", () => {
  it("stają, gdy wyjdą z pola widzenia, i wracają, gdy w nie wejdą", async () => {
    // Pętla chodząca przez całą wizytę dekoduje obraz, którego nikt nie widzi.
    const { useOdtwarzajWWidoku } = await import("../motion");
    const { renderHook } = await import("@testing-library/react");

    type Zgloszenie = (wpisy: Array<{ isIntersecting: boolean }>) => void;
    let zglos: Zgloszenie | undefined;
    const pierwotny = window.IntersectionObserver;
    // @ts-expect-error — atrapa obserwatora na czas testu
    window.IntersectionObserver = class {
      constructor(fn: Zgloszenie) {
        zglos = fn;
      }
      observe() {}
      disconnect() {}
    };

    const element = document.createElement("video");
    let grane = 0;
    let stanie = 0;
    element.play = () => {
      grane += 1;
      return Promise.resolve();
    };
    element.pause = () => {
      stanie += 1;
    };
    renderHook(() => useOdtwarzajWWidoku({ current: element }));

    zglos?.([{ isIntersecting: true }]);
    expect(grane).toBe(1);
    zglos?.([{ isIntersecting: false }]);
    expect(stanie).toBe(1);
    zglos?.([{ isIntersecting: true }]);
    expect(grane).toBe(2);

    window.IntersectionObserver = pierwotny;
  });
});

describe("wejście i wyjście z aplikacji", () => {
  it("logowanie nie puszcza filmu o logowaniu pod formularzem", async () => {
    // Ujęcie „logowanie” pokazuje to, co dopiero ma się wydarzyć, a chodziło w tle pól,
    // w których człowiek właśnie czyta.
    const { Login } = await import("../components/login");
    const { container } = render(<Login />);
    expect(container.querySelector("video")).toBeNull();
    expect(screen.getByRole("link", { name: "Zaloguj się" })).toBeTruthy();
  });
});

describe("panel rozmów na telefonie", () => {
  // Przesunięty za krawędź panel dalej stoi w kolejności tabulacji i w drzewie
  // dostępności: pomiar na ekranie 390 px pokazał pięć takich kontrolek („Zamknij
  // panel”, pole szukania, „Nowa rozmowa”, „Więcej działań”, przycisk konta).
  const zrodlo = sidebarSource;

  it("schowany panel znika też dla klawiatury", () => {
    expect(zrodlo).toContain('invisible -translate-x-full');
  });

  it("na komputerze panel zostaje widoczny", () => {
    expect(zrodlo).toContain("md:visible");
  });

  it("chowanie nadal jest płynne", () => {
    expect(zrodlo).toContain("transition-[transform,visibility]");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
