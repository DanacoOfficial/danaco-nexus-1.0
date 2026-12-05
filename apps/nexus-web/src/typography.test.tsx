// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/typography.test.tsx
// Responsibility:   Implements typography.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useRef, useState } from "react";
import { describe, expect, it } from "vitest";
import { act, render, waitFor } from "@testing-library/react";
import { NBSP, poprawTypografie, typografia, useTypografia } from "./typography";

describe("typografia — twarde spacje", () => {
  it("jednoliterowe spójniki i przyimki łączą się z następnym słowem", () => {
    expect(typografia("Zbadaj temat i dostań raport z przypisami.")).toBe(
      `Zbadaj temat i${NBSP}dostań raport z${NBSP}przypisami.`,
    );
    // Kilka pod rząd i wielka litera na początku zdania.
    expect(typografia("W domu a i o tym")).toBe(`W${NBSP}domu a${NBSP}i${NBSP}o${NBSP}tym`);
    // Na końcu węzła (dalej jest odsyłacz) też — inaczej „w” zostałoby na końcu wiersza.
    expect(typografia("Szukaj w ")).toBe(`Szukaj w${NBSP}`);
  });

  it("nie rusza liter będących częścią słowa, skrótu albo adresu", () => {
    expect(typografia("raport.w sieci")).toBe("raport.w sieci");
    expect(typografia("abc/w domu")).toBe("abc/w domu");
    expect(typografia("Z-Image, format A4")).toBe("Z-Image, format A4");
    expect(typografia("zdanie bez takich słów")).toBe("zdanie bez takich słów");
  });

  it("myślnik, liczba z jednostką i skróty — jak w wiadomościach", () => {
    expect(typografia("Plik — wynik")).toBe(`Plik${NBSP}— wynik`);
    expect(typografia("Plik do 2 GB, 7 dni i 20 zł")).toBe(`Plik do 2${NBSP}GB, 7${NBSP}dni i${NBSP}20${NBSP}zł`);
    expect(typografia("np. faktura, rozdz. 4")).toBe(`np.${NBSP}faktura, rozdz.${NBSP}4`);
  });

  it("półpauza „–” dostaje twardą spację tak samo jak pauza „—”", () => {
    expect(typografia("Plik – wynik")).toBe(`Plik${NBSP}– wynik`);
    expect(typografia("Jedno zdanie wystarczy – Nexus robi resztę")).toBe(
      `Jedno zdanie wystarczy${NBSP}– Nexus robi resztę`,
    );
    // Pauza zostaje pauzą, a półpauza półpauzą: znak nie jest podmieniany.
    expect(typografia("A — b i c – d")).toBe(`A${NBSP}— b i${NBSP}c${NBSP}– d`);
  });

  it("nie łamie zakresów bez spacji, adresów i wyrażeń bez odstępu", () => {
    for (const tekst of ["10–20 zadań", "od 9–17", "https://danaco-nexus.pl/portal/cennik–test", "a–b", "Pro–Grupa"]) {
      expect(typografia(tekst).includes(`${NBSP}–`), tekst).toBe(false);
    }
    expect(typografia("10–20 zł")).toBe(`10–20${NBSP}zł`);
    // Spacja po półpauzie zostaje zwykła: półpauza nie zaczyna wiersza, ale może go kończyć.
    expect(typografia("Plik – wynik")).toBe(`Plik${NBSP}– wynik`);
  });

  it("drugi przebieg niczego nie zmienia", () => {
    const raz = typografia("Nexus robi to w tle i oddaje plik — 2 GB, a w domu – 3 dni.");
    expect(typografia(raz)).toBe(raz);
  });

  it("pomija kod, pola edycji i skrypty", () => {
    const korzen = document.createElement("div");
    korzen.innerHTML =
      '<p>raport z przypisami</p><code>a b</code><pre>i c</pre><script type="application/ld+json">{"x":"a b"}</script>';
    poprawTypografie(korzen);
    expect(korzen.querySelector("p")?.textContent).toBe(`raport z${NBSP}przypisami`);
    expect(korzen.querySelector("code")?.textContent).toBe("a b");
    expect(korzen.querySelector("pre")?.textContent).toBe("i c");
    expect(korzen.querySelector("script")?.textContent).toBe('{"x":"a b"}');
  });

  it("poprawia tekst dopisany przez Reacta po pierwszym rysowaniu", async () => {
    let zmien: (tekst: string) => void = () => {};
    function Strona() {
      const element = useRef<HTMLDivElement>(null);
      const [tekst, setTekst] = useState("Pierwsze zadanie w tle");
      zmien = setTekst;
      useTypografia(element);
      return (
        <div ref={element}>
          <p>{tekst}</p>
        </div>
      );
    }
    const { container } = render(<Strona />);
    await waitFor(() => expect(container.querySelector("p")?.textContent).toBe(`Pierwsze zadanie w${NBSP}tle`));
    act(() => zmien("Plik z faktury i paragonu"));
    await waitFor(() =>
      expect(container.querySelector("p")?.textContent).toBe(`Plik z${NBSP}faktury i${NBSP}paragonu`),
    );
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
