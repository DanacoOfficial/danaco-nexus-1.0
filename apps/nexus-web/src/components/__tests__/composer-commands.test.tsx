// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/__tests__/composer-commands.test.tsx
// Responsibility:   Implements composer-commands.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Composer } from "../composer";
import type { ListaPolecen } from "../commands";

vi.mock("../../voice/use-dictation", () => ({
  dyktowanieDostepne: () => false,
  useDyktowanie: () => ({ stan: "bezczynny", blad: "", przelacz: vi.fn(), wyczyscBlad: vi.fn() }),
}));

const LISTA: ListaPolecen = {
  grupy: [
    { id: "praca", nazwa: "Praca w rozmowie" },
    { id: "skille", nazwa: "Skille" },
    { id: "informacje", nazwa: "Informacje" },
  ],
  polecenia: [
    { nazwa: "compact", grupa: "praca", grupa_nazwa: "Praca w rozmowie", opis: "Streszcza rozmowę.", argumenty: "", tryby: [], aliasy: [] },
    { nazwa: "code-review", grupa: "skille", grupa_nazwa: "Skille", opis: "Przegląd zmian w kodzie.", argumenty: "[zakres]", tryby: ["code"], aliasy: ["review"] },
    { nazwa: "context", grupa: "informacje", grupa_nazwa: "Informacje", opis: "Ile kontekstu zajmuje rozmowa.", argumenty: "", tryby: [], aliasy: [] },
  ],
};

vi.mock("../commands", async (oryginal) => ({
  ...(await oryginal<typeof import("../commands")>()),
  wczytajPolecenia: () => Promise.resolve(LISTA),
}));

afterEach(cleanup);

function renderuj(onSend = vi.fn().mockResolvedValue(true)) {
  render(
    <Composer
      conversationId="r1"
      running={false}
      onSend={onSend}
      onStop={vi.fn()}
      droppedFiles={[]}
      onDroppedConsumed={vi.fn()}
      prefill=""
      onPrefillConsumed={vi.fn()}
    />,
  );
  return { pole: screen.getByLabelText("Wiadomość do Nexusa") as HTMLTextAreaElement, onSend };
}

describe("Composer – menu poleceń „/”", () => {
  it("po „/” pokazuje polecenia w grupach z opisem po polsku", async () => {
    const { pole } = renderuj();
    fireEvent.change(pole, { target: { value: "/" } });
    const menu = await screen.findByRole("listbox", { name: "Polecenia" });
    expect(menu.textContent).toContain("Praca w rozmowie");
    expect(menu.textContent).toContain("Informacje");
    const opcja = screen.getByRole("option", { name: /\/compact/ });
    expect(opcja.getAttribute("title")).toBe("Streszcza rozmowę.");
    expect(screen.getByRole("option", { name: /\/code-review/ }).getAttribute("title")).toBe("Przegląd zmian w kodzie. (sesja Kod)");
  });

  it("zawęża listę po wpisanym początku nazwy i aliasie", async () => {
    const { pole } = renderuj();
    fireEvent.change(pole, { target: { value: "/co" } });
    await screen.findByRole("listbox");
    expect(screen.getAllByRole("option")).toHaveLength(3);
    fireEvent.change(pole, { target: { value: "/rev" } });
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(1));
    expect(screen.getByRole("option").textContent).toContain("/code-review");
  });

  it("Enter wybiera polecenie zamiast wysyłać, Escape zamyka menu", async () => {
    const { pole, onSend } = renderuj();
    fireEvent.change(pole, { target: { value: "/con" } });
    await screen.findByRole("listbox");
    fireEvent.keyDown(pole, { key: "Enter" });
    expect(pole.value).toBe("/context ");
    expect(onSend).not.toHaveBeenCalled();
    expect(screen.queryByRole("listbox")).toBeNull();
    fireEvent.change(pole, { target: { value: "/" } });
    await screen.findByRole("listbox");
    fireEvent.keyDown(pole, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("strzałki zmieniają wybraną pozycję", async () => {
    const { pole } = renderuj();
    fireEvent.change(pole, { target: { value: "/" } });
    await screen.findByRole("listbox");
    fireEvent.keyDown(pole, { key: "ArrowDown" });
    expect(screen.getAllByRole("option")[1].getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(pole, { key: "Tab" });
    expect(pole.value).toBe("/code-review ");
  });

  it("zwykły tekst i ścieżka nie otwierają menu", async () => {
    const { pole } = renderuj();
    fireEvent.change(pole, { target: { value: "zrób /compact" } });
    fireEvent.change(pole, { target: { value: "/usr/bin" } });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("listbox")).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
