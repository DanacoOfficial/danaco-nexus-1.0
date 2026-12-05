// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/motion/__tests__/screen-transitions.test.tsx
// Responsibility:   Implements screen-transitions.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Domknięcie logowania: znak w ruchu, nie makieta produktu.
//
// Pakiet ruchu wydał na logowanie ujęcie `logowanie-ciemny`/`logowanie-jasny`, ale to
// makieta: cudzy formularz z wpisanym adresem i powitanie „Dzień dobry, Dariuszu”.
// Test pilnuje, że wejście do aplikacji i wejście na konto próbne rysują znak.

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { EkranPrzejscia } from "../screen-transitions";

afterEach(cleanup);

describe("ekran przejścia", () => {
  it("przy podanym momencie rysuje znak, a nie nagranie", () => {
    const { container } = render(<EkranPrzejscia moment="logowanie" etykieta="Logowanie" onKoniec={() => undefined} />);
    expect(container.querySelector(".znak-ruch")?.getAttribute("data-moment")).toBe("logowanie");
    expect(container.querySelector("video")).toBeNull();
  });

  it("bez momentu zostaje przy nagraniu z pakietu", () => {
    const { container } = render(
      <EkranPrzejscia nazwa="moment-wylogowanie" etykieta="Wylogowywanie" onKoniec={() => undefined} />,
    );
    expect(container.querySelector("video")).not.toBeNull();
    expect(container.querySelector(".znak-ruch")).toBeNull();
  });

  it("przepuszcza dalej także wtedy, gdy nic się nie odtworzy", () => {
    vi.useFakeTimers();
    const koniec = vi.fn();
    render(<EkranPrzejscia moment="logowanie" etykieta="Logowanie" onKoniec={koniec} bezpiecznikMs={900} />);
    expect(koniec).not.toHaveBeenCalled();
    vi.advanceTimersByTime(900);
    expect(koniec).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
