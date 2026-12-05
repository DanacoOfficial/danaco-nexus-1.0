// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/__tests__/composer-add-with-files.test.tsx
// Responsibility:   Implements composer-add-with-files.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Composer } from "../composer";

const lista = vi.hoisted(() => vi.fn());
const wgraj = vi.hoisted(() => vi.fn());

vi.mock("../../modules/files/api", () => ({ plikiApi: { zawartosc: lista } }));
vi.mock("../../api", async (oryginal) => ({ ...(await oryginal<typeof import("../../api")>()), uploadFile: wgraj }));
vi.mock("../../voice/use-dictation", () => ({
  dyktowanieDostepne: () => false,
  useDyktowanie: () => ({ stan: "bezczynny", blad: "", przelacz: vi.fn(), wyczyscBlad: vi.fn() }),
}));

const pliki = [
  { id: "p1", name: "oferta.pdf", tytul: "Oferta", mime: "application/pdf", size: 2048, created_at: "2026-09-01", katalog_id: null },
  { id: "p2", name: "notatki.md", tytul: "", mime: "text/markdown", size: 100, created_at: "2026-09-02", katalog_id: null },
];

beforeAll(() => {
  // jsdom nie ma <dialog>.showModal
  HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function pokaz(onSend = vi.fn().mockResolvedValue(true)) {
  lista.mockResolvedValue({ pliki, przestrzen: { zajete: 0, limit: 1, opis_limitu: "", plan: "pro" } });
  render(
    <Composer
      conversationId="c1"
      running={false}
      onSend={onSend}
      onStop={vi.fn()}
      droppedFiles={[]}
      onDroppedConsumed={vi.fn()}
      prefill=""
      onPrefillConsumed={vi.fn()}
    />,
  );
  return onSend;
}

describe("Composer – Dodaj z Plików", () => {
  it("dołącza wybrany plik przez identyfikator, bez ponownego wgrania", async () => {
    const onSend = pokaz();
    fireEvent.click(screen.getByRole("button", { name: "Dodaj z Plików" }));
    fireEvent.click(await screen.findByRole("checkbox", { name: /Oferta/ }));
    fireEvent.click(screen.getByRole("button", { name: "Dodaj wybrane" }));
    expect(screen.getByText("oferta.pdf")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Wiadomość do Nexusa"), { target: { value: "Streść" } });
    fireEvent.click(screen.getByRole("button", { name: "Wyślij" }));
    await waitFor(() => expect(onSend).toHaveBeenCalled());
    expect(onSend).toHaveBeenCalledWith("Streść", [expect.objectContaining({ id: "p1", name: "oferta.pdf", mime: "application/pdf", size: 2048 })]);
    expect(wgraj).not.toHaveBeenCalled();
  });

  it("nie dodaje drugi raz pliku, który już jest dołączony", async () => {
    pokaz();
    for (let i = 0; i < 2; i++) {
      fireEvent.click(screen.getByRole("button", { name: "Dodaj z Plików" }));
      const pole = await screen.findAllByRole("checkbox");
      fireEvent.click(pole[0]);
      fireEvent.click(screen.getByRole("button", { name: "Dodaj wybrane" }));
    }
    expect(screen.getAllByRole("button", { name: "Usuń załącznik" })).toHaveLength(2);
  });

  it("przekazuje wyszukiwanie do listy plików konta", async () => {
    pokaz();
    fireEvent.click(screen.getByRole("button", { name: "Dodaj z Plików" }));
    await screen.findByRole("checkbox", { name: /Oferta/ });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "notat" } });
    await waitFor(() => expect(lista).toHaveBeenLastCalledWith({ q: "notat" }));
  });

  it("Anuluj zamyka okno i nic nie dołącza", async () => {
    pokaz();
    fireEvent.click(screen.getByRole("button", { name: "Dodaj z Plików" }));
    await screen.findByRole("checkbox", { name: /Oferta/ });
    fireEvent.click(screen.getByRole("button", { name: "Anuluj" }));
    expect(screen.queryByRole("button", { name: "Usuń załącznik" })).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
