// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/windows-app.test.tsx
// Responsibility:   Implements windows-app.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Potwierdzenia i pytania w modułach idą przez okna aplikacji, nie przez okna przeglądarki.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const api = {
  list: vi.fn(),
  kit: vi.fn(),
  publikacja: vi.fn(),
  remove: vi.fn(),
  get: vi.fn(),
  conversation: vi.fn(),
  publish: vi.fn(),
  unpublish: vi.fn(),
  saveVersion: vi.fn(),
  restore: vi.fn(),
};
vi.mock("../modules/pages/api", async (oryginal) => {
  const rzeczywisty = await oryginal<typeof import("../modules/pages/api")>();
  return { ...rzeczywisty, sitesApi: { ...rzeczywisty.sitesApi, ...api } };
});
vi.mock("../modules/_creative/chat-panel", () => ({ ChatPanel: () => null }));
vi.mock("../modules/_creative/use-conversation", () => ({
  useConversation: () => ({ detail: null, running: false, error: "", clearError: () => undefined, send: async () => true, stop: () => undefined, reload: () => undefined }),
}));

const STRONA = {
  address: "kancelaria",
  title: "Kancelaria Nowak",
  description: "",
  created_at: "2026-09-20T10:00:00Z",
  updated_at: "2026-09-20T10:00:00Z",
  published_at: null as string | null,
  published_version: null,
  publish_request: null,
  conversation_id: null,
  versions: [{ id: "v1", note: "Pierwsza", created_at: "2026-09-20T10:00:00Z", files: 3 }],
  public_url: "https://example.pl/s/kancelaria/",
  files: [{ path: "index.html", size: 1200, modified: "2026-09-20T10:00:00Z" }],
  preview_url: "/preview/kancelaria/",
};

let oknoPotwierdzenia: ReturnType<typeof vi.spyOn>;
let oknoPytania: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  api.list.mockResolvedValue([STRONA]);
  api.kit.mockResolvedValue({ dostepny: false, presety: [], motywy: [], szablony: [] });
  api.publikacja.mockResolvedValue({ limit: null, opublikowane: 0, probny: false });
  api.get.mockResolvedValue(STRONA);
  api.conversation.mockResolvedValue({ conversation_id: "r1" });
  for (const nazwa of ["remove", "publish", "unpublish", "saveVersion", "restore"] as const) api[nazwa].mockResolvedValue({});
  oknoPotwierdzenia = vi.spyOn(window, "confirm");
  oknoPytania = vi.spyOn(window, "prompt");
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  for (const funkcja of Object.values(api)) funkcja.mockReset();
});

const dialog = async (nazwa: string) => within(await screen.findByRole("dialog", { name: nazwa }));

describe("Strony – lista", () => {
  it("usunięcie strony pyta w oknie aplikacji i dopiero po zgodzie woła serwer", async () => {
    const { SiteList } = await import("../modules/pages/site-list");
    render(<SiteList onOpen={() => undefined} />);

    fireEvent.click(await screen.findByRole("button", { name: "Usuń Kancelaria Nowak" }));
    const okno = await dialog("Usunąć stronę?");
    expect(okno.getByText(/razem z wersjami i publikacją/)).toBeTruthy();
    fireEvent.click(okno.getByRole("button", { name: "Anuluj" }));
    expect(api.remove).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Usuń Kancelaria Nowak" }));
    fireEvent.click((await dialog("Usunąć stronę?")).getByRole("button", { name: "Usuń stronę" }));
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith("kancelaria"));
    expect(oknoPotwierdzenia).not.toHaveBeenCalled();
  });
});

describe("Strony – edytor", () => {
  it("publikacja wymaga potwierdzenia w oknie aplikacji", async () => {
    const { SiteEditor } = await import("../modules/pages/site-editor");
    render(<SiteEditor address="kancelaria" onBack={() => undefined} openConversation={() => undefined} />);

    fireEvent.click(await screen.findByRole("button", { name: /^Opublikuj$/ }));
    const okno = await dialog("Opublikować stronę?");
    expect(okno.getByText(/dostępna publicznie dla każdego/)).toBeTruthy();
    fireEvent.click(okno.getByRole("button", { name: "Opublikuj" }));

    await waitFor(() => expect(api.publish).toHaveBeenCalledWith("kancelaria"));
    expect(oknoPotwierdzenia).not.toHaveBeenCalled();
  });

  it("zapis wersji pyta o opcjonalny opis w oknie z polem tekstowym", async () => {
    const { SiteEditor } = await import("../modules/pages/site-editor");
    render(<SiteEditor address="kancelaria" onBack={() => undefined} openConversation={() => undefined} />);
    await screen.findByText("Kancelaria Nowak");
    fireEvent.click(screen.getByRole("button", { name: "Wersje" }));
    const zapisz = screen.queryByRole("button", { name: /Zapisz wersję/ });
    if (!zapisz) throw new Error("brak przycisku zapisu wersji");
    fireEvent.click(zapisz);

    const okno = await dialog("Zapisz wersję");
    fireEvent.change(okno.getByLabelText("Opis wersji"), { target: { value: "Przed zmianą cennika" } });
    fireEvent.click(okno.getByRole("button", { name: "Zapisz" }));

    await waitFor(() => expect(api.saveVersion).toHaveBeenCalledWith("kancelaria", "Przed zmianą cennika"));
    expect(oknoPytania).not.toHaveBeenCalled();
  });

  it("przywrócenie wersji i wycofanie publikacji też pytają w oknie aplikacji", async () => {
    api.get.mockResolvedValue({ ...STRONA, published_at: "2026-09-21T10:00:00Z", published_version: "v1" });
    const { SiteEditor } = await import("../modules/pages/site-editor");
    render(<SiteEditor address="kancelaria" onBack={() => undefined} openConversation={() => undefined} />);

    fireEvent.click(await screen.findByRole("button", { name: "Wycofaj" }));
    fireEvent.click((await dialog("Wycofać publikację?")).getByRole("button", { name: "Wycofaj" }));
    await waitFor(() => expect(api.unpublish).toHaveBeenCalledWith("kancelaria"));

    fireEvent.click(screen.getByRole("button", { name: "Wersje" }));
    fireEvent.click(await screen.findByRole("button", { name: "Przywróć" }));
    fireEvent.click((await dialog("Przywrócić wersję v1?")).getByRole("button", { name: "Przywróć" }));
    await waitFor(() => expect(api.restore).toHaveBeenCalledWith("kancelaria", "v1"));
    expect(oknoPotwierdzenia).not.toHaveBeenCalled();
  });
});

describe("Baza wiedzy", () => {
  it("zmiana nazwy i usunięcie kolekcji idą przez okna aplikacji", async () => {
    const { researchApi } = await import("../modules/research/api");
    const kolekcja = { id: "k1", name: "Umowy", description: "", sources: 2, notes: 1, created_at: "", updated_at: "" };
    vi.spyOn(researchApi, "collections").mockResolvedValue([kolekcja]);
    vi.spyOn(researchApi, "sources").mockResolvedValue([]);
    vi.spyOn(researchApi, "notes").mockResolvedValue([]);
    const zmien = vi.spyOn(researchApi, "updateCollection").mockResolvedValue(kolekcja);
    const usun = vi.spyOn(researchApi, "deleteCollection").mockResolvedValue({ ok: true } as never);
    const { module: wiedza } = await import("../modules/knowledge");
    render(<wiedza.Page openConversation={() => undefined} openModule={() => undefined} openChat={() => undefined} />);

    fireEvent.click(await screen.findByRole("button", { name: "Zmień nazwę kolekcji" }));
    const pytanie = await dialog("Zmień nazwę kolekcji");
    const pole = pytanie.getByLabelText("Nazwa kolekcji") as HTMLInputElement;
    expect(pole.value).toBe("Umowy");
    fireEvent.change(pole, { target: { value: "Umowy najmu" } });
    fireEvent.click(pytanie.getByRole("button", { name: "Zapisz" }));
    await waitFor(() => expect(zmien).toHaveBeenCalledWith("k1", { name: "Umowy najmu" }));

    fireEvent.click(screen.getByRole("button", { name: "Usuń kolekcję" }));
    const potwierdzenie = await dialog("Usunąć kolekcję?");
    expect(potwierdzenie.getByText(/Zostanie usuniętych 3 źródeł i notatek/)).toBeTruthy();
    fireEvent.click(potwierdzenie.getByRole("button", { name: "Usuń kolekcję" }));
    await waitFor(() => expect(usun).toHaveBeenCalledWith("k1"));
    expect(oknoPotwierdzenia).not.toHaveBeenCalled();
    expect(oknoPytania).not.toHaveBeenCalled();
  });
});

describe("Strony – przycisk publikacji", () => {
  it("jest nieaktywny, dopóki asystent nie zbuduje pierwszego szkicu, i podaje powód", async () => {
    api.get.mockResolvedValue({ ...STRONA, files: [] });
    const { SiteEditor } = await import("../modules/pages/site-editor");
    render(<SiteEditor address="kancelaria" onBack={() => undefined} openConversation={() => undefined} />);

    const przycisk = await screen.findByRole("button", { name: /^Opublikuj$/ });
    await waitFor(() => expect(przycisk.getAttribute("aria-disabled")).toBe("true"));
    fireEvent.click(przycisk);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(api.publish).not.toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
