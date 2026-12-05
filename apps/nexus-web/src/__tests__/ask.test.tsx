// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/ask.test.tsx
// Responsibility:   Implements ask.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Okno z polem tekstowym zamiast window.prompt: obietnica z walidacją i anulowaniem.

import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useConfirm, useZapytaj } from "../modules/_office/ui";

afterEach(cleanup);

function Sonda({ opcje }: { opcje?: Parameters<ReturnType<typeof useZapytaj>[0]>[0] }) {
  const [zapytaj, okno] = useZapytaj();
  const [wynik, setWynik] = useState<string>("brak");
  return (
    <div>
      <button
        type="button"
        onClick={async () => {
          const odpowiedz = await zapytaj(opcje ?? { tytul: "Nowy katalog", etykieta: "Nazwa katalogu" });
          setWynik(odpowiedz === null ? "anulowano" : `wpis:${odpowiedz}`);
        }}
      >
        Otwórz
      </button>
      <output>{wynik}</output>
      {okno}
    </div>
  );
}

const otworz = () => fireEvent.click(screen.getByRole("button", { name: "Otwórz" }));
const wynik = () => document.querySelector("output")?.textContent;

describe("useZapytaj", () => {
  it("pokazuje okno aplikacji z podpisanym polem, a zatwierdzony wpis jest obcięty ze spacji", async () => {
    render(<Sonda />);
    otworz();

    expect(screen.getByRole("dialog", { name: "Nowy katalog" })).toBeTruthy();
    const pole = screen.getByLabelText("Nazwa katalogu");
    fireEvent.change(pole, { target: { value: "  Faktury 2026  " } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));

    await waitFor(() => expect(wynik()).toBe("wpis:Faktury 2026"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("wartość początkowa trafia do pola, a Enter zatwierdza", async () => {
    render(<Sonda opcje={{ tytul: "Zmień nazwę", etykieta: "Nowa nazwa", wartosc: "Stara nazwa" }} />);
    otworz();

    const pole = screen.getByLabelText("Nowa nazwa") as HTMLInputElement;
    expect(pole.value).toBe("Stara nazwa");
    fireEvent.submit(pole.closest("form") as HTMLFormElement);

    await waitFor(() => expect(wynik()).toBe("wpis:Stara nazwa"));
  });

  it("puste pole nie przechodzi i pokazuje komunikat pod polem", async () => {
    render(<Sonda />);
    otworz();

    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));

    expect(screen.getByText("Wpisz wartość.")).toBeTruthy();
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(wynik()).toBe("brak");
  });

  it("własna walidacja blokuje zatwierdzenie i znika po poprawce wpisu", async () => {
    render(
      <Sonda
        opcje={{
          tytul: "Nowy projekt",
          etykieta: "Nazwa projektu",
          waliduj: (wpis) => (/^[a-z0-9-]+$/.test(wpis) ? null : "Użyj małych liter, cyfr i myślników."),
        }}
      />,
    );
    otworz();
    const pole = screen.getByLabelText("Nazwa projektu");

    fireEvent.change(pole, { target: { value: "Zły Projekt" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(screen.getByText("Użyj małych liter, cyfr i myślników.")).toBeTruthy();
    expect(wynik()).toBe("brak");

    fireEvent.change(pole, { target: { value: "dobry-projekt" } });
    expect(screen.queryByText("Użyj małych liter, cyfr i myślników.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    await waitFor(() => expect(wynik()).toBe("wpis:dobry-projekt"));
  });

  it("pole opcjonalne przyjmuje pusty wpis", async () => {
    render(<Sonda opcje={{ tytul: "Opis wersji", etykieta: "Opis", dozwolonePuste: true, potwierdz: "Dalej" }} />);
    otworz();

    fireEvent.click(screen.getByRole("button", { name: "Dalej" }));

    await waitFor(() => expect(wynik()).toBe("wpis:"));
  });

  it("Anuluj i Esc dają null", async () => {
    render(<Sonda />);
    otworz();
    fireEvent.click(screen.getByRole("button", { name: "Anuluj" }));
    await waitFor(() => expect(wynik()).toBe("anulowano"));

    otworz();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(wynik()).toBe("anulowano"));
  });
});

describe("useConfirm na przyciskach biblioteki", () => {
  it("potwierdzenie usuwa przez przycisk destrukcyjny i zwraca prawdę", async () => {
    function Potwierdzenie() {
      const [potwierdz, okno] = useConfirm();
      const [wynik, setWynik] = useState("brak");
      return (
        <div>
          <button type="button" onClick={async () => setWynik((await potwierdz({ title: "Usunąć?", message: "Tak?", confirmLabel: "Usuń", danger: true })) ? "tak" : "nie")}>
            Pytaj
          </button>
          <output>{wynik}</output>
          {okno}
        </div>
      );
    }
    render(<Potwierdzenie />);
    fireEvent.click(screen.getByRole("button", { name: "Pytaj" }));
    fireEvent.click(screen.getByRole("button", { name: "Usuń" }));
    await waitFor(() => expect(document.querySelector("output")?.textContent).toBe("tak"));
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
