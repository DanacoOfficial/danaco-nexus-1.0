// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/code/__tests__/sessions-modes.test.tsx
// Responsibility:   Implements sessions-modes.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// 7.6 planu naprawy: wybór trybu drugiej sesji, gałąź sesji, scalenie z konfliktami i tryb przeglądu.

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const kodApi = vi.hoisted(() => ({
  conversations: vi.fn(),
  createConversation: vi.fn(),
  utworzSesje: vi.fn(),
  scalSesje: vi.fn(),
}));
const wyslij = vi.hoisted(() => vi.fn());

vi.mock("../api", async (oryginal) => ({ ...(await oryginal<typeof import("../api")>()), kodApi }));
vi.mock("../../../api", async (oryginal) => ({
  ...(await oryginal<typeof import("../../../api")>()),
  api: { conversation: vi.fn().mockResolvedValue({ turns: [], active_run: null }), sendMessage: wyslij, cancelRun: vi.fn() },
  subscribeRun: vi.fn(() => () => undefined),
}));

import { ApiError } from "../../../api";
import { SesjaKodu } from "../session-code";

const wspolna = { id: "s1", title: "Pierwsza", updated_at: "2026-09-29T10:00:00Z", tryb: "wspolne", galaz: "main", drzewo: "" };
const osobna = {
  id: "s2",
  title: "Druga",
  updated_at: "2026-09-29T11:00:00Z",
  tryb: "drzewo",
  galaz: "nexus/sesja-ab12cd34",
  drzewo: ".nexus-sesje/s2",
};

function pokaz() {
  return render(<SesjaKodu project="sklep-demo" onRunFinished={() => undefined} openConversation={() => undefined} />);
}

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  kodApi.conversations.mockResolvedValue([wspolna]);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("sesje kodu: tryby", () => {
  it("pierwsza sesja powstaje bez pytania o tryb", async () => {
    kodApi.conversations.mockResolvedValue([]);
    kodApi.createConversation.mockResolvedValue(wspolna);
    pokaz();
    await waitFor(() => expect(kodApi.conversations).toHaveBeenCalled());
    fireEvent.click(await screen.findByRole("button", { name: "Nowa" }));
    await waitFor(() => expect(kodApi.createConversation).toHaveBeenCalledWith("sklep-demo"));
    expect(screen.queryByRole("group", { name: "Tryb nowej sesji" })).toBeNull();
  });

  it("druga sesja pyta o tryb i zakłada osobne drzewo z nazwą gałęzi", async () => {
    kodApi.utworzSesje.mockResolvedValue(osobna);
    pokaz();
    await screen.findByText("main");
    fireEvent.click(screen.getByRole("button", { name: "Nowa" }));
    expect(screen.getByRole("radio", { name: /Jedna sesja na jednej gałęzi/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: /Nowe drzewo robocze/ }));
    fireEvent.click(screen.getByRole("button", { name: "Załóż sesję" }));
    await waitFor(() => expect(kodApi.utworzSesje).toHaveBeenCalledWith("sklep-demo", "drzewo"));
    expect(await screen.findByText("nexus/sesja-ab12cd34")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Scal do main" })).toBeTruthy();
  });

  it("wynik scalenia z konfliktem wymienia pliki", async () => {
    kodApi.conversations.mockResolvedValue([osobna]);
    kodApi.scalSesje.mockResolvedValue({
      scalono: false,
      konflikty: ["src/a.py", "README.md"],
      galaz: osobna.galaz,
      galaz_bazowa: "main",
    });
    pokaz();
    fireEvent.click(await screen.findByRole("button", { name: "Scal do main" }));
    await waitFor(() => expect(kodApi.scalSesje).toHaveBeenCalledWith("sklep-demo", "s2"));
    expect(await screen.findByText(/konflikty w plikach/)).toBeTruthy();
    expect(screen.getByText("src/a.py")).toBeTruthy();
    expect(screen.getByText("README.md")).toBeTruthy();
  });

  it("scalenie bez konfliktu potwierdza wynik", async () => {
    kodApi.conversations.mockResolvedValue([osobna]);
    kodApi.scalSesje.mockResolvedValue({ scalono: true, konflikty: [], galaz: osobna.galaz, galaz_bazowa: "main" });
    pokaz();
    fireEvent.click(await screen.findByRole("button", { name: "Scal do main" }));
    expect(await screen.findByText(/Scalono gałąź/)).toBeTruthy();
  });

  it("409 z blokady włącza tryb przeglądu i blokuje wysyłanie", async () => {
    wyslij.mockRejectedValue(
      new ApiError(409, "W projekcie pracuje sesja „Druga”. Ta sesja działa w trybie przeglądu – do równoległej pracy służy osobne drzewo robocze."),
    );
    pokaz();
    await screen.findByText("main");
    const pole = screen.getByRole("textbox", { name: "Polecenie" }) as HTMLTextAreaElement;
    fireEvent.change(pole, { target: { value: "Zmień plik" } });
    fireEvent.click(screen.getByRole("button", { name: "Wyślij" }));
    expect(await screen.findByText("Tryb przeglądu.")).toBeTruthy();
    expect(pole.disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
    expect(pole.disabled).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
