// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/cloud/__tests__/udostepnianie.test.tsx
// Responsibility:   Implements udostepnianie.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Okno udostępniania w Chmurze: wybór „Tylko podgląd / Może edytować” przy nowym linku (plik i folder)
// i przełączanie prawa edycji istniejącego linku.

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type CloudEntry, type CloudShare } from "../api";
import { ShareDialog } from "../dialogs";

function wpis(nazwa: string, rodzaj: "file" | "folder"): CloudEntry {
  return {
    path: `/${nazwa}`,
    name: nazwa,
    type: rodzaj,
    size: rodzaj === "file" ? 12 : null,
    modified: "2026-09-01T10:00:00+02:00",
    mime: rodzaj === "file" ? "text/plain" : null,
    etag: "e",
    fileid: 1,
    favorite: false,
    permissions: "",
    has_preview: false,
    shared_link: false,
    shared: false,
  };
}

const wywolania: { url: string; metoda: string; tresc: Record<string, unknown> | null }[] = [];
let linki: CloudShare[] = [];

function link(edycja: boolean): CloudShare {
  return {
    id: "7",
    url: "https://cloud.example.pl/s/tok7",
    token: "tok7",
    path: "/Oferta.txt",
    expires: null,
    has_password: false,
    permissions: edycja ? 19 : 17,
    edycja,
    rodzaj: "plik",
    webdav_url: edycja ? "https://cloud.example.pl/public.php/dav/files/tok7" : "",
    label: "",
  };
}

beforeEach(() => {
  wywolania.length = 0;
  linki = [];
  Object.assign(navigator, { clipboard: { writeText: vi.fn(async () => undefined) } });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const metoda = (init.method ?? "GET").toUpperCase();
      const tresc = init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null;
      wywolania.push({ url, metoda, tresc });
      const json = (dane: unknown, status = 200) => new Response(JSON.stringify(dane), { status, headers: { "Content-Type": "application/json" } });
      if (url.startsWith("/api/cloud/udostepnienia") && metoda === "GET") return json(linki);
      if (url === "/api/cloud/udostepnienia" && metoda === "POST") {
        linki = [link(Boolean(tresc?.allow_edit))];
        return json(linki[0], 201);
      }
      if (url === "/api/cloud/udostepnienia/7" && metoda === "PATCH") {
        linki = [link(Boolean(tresc?.allow_edit))];
        return json(linki[0]);
      }
      return json({});
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("link do pliku: podgląd albo edycja", () => {
  it("domyślnie tworzy link tylko do podglądu", async () => {
    render(<ShareDialog entry={wpis("Oferta.txt", "file")} onClose={() => undefined} onChanged={() => undefined} />);
    expect((screen.getByRole("radio", { name: /Tylko podgląd/ }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /Utwórz link i skopiuj/ }));
    await waitFor(() => expect(wywolania.some((w) => w.metoda === "POST")).toBe(true));
    expect(wywolania.find((w) => w.metoda === "POST")?.tresc).toMatchObject({ path: "/Oferta.txt", allow_edit: false });
    expect(await screen.findByText("tylko podgląd")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /adres zapisu/ })).toBeNull();
  });

  it("„Może edytować” wysyła allow_edit, pokazuje adres zapisu i pozwala wrócić do podglądu", async () => {
    render(<ShareDialog entry={wpis("Oferta.txt", "file")} onClose={() => undefined} onChanged={() => undefined} />);
    const edycja = screen.getByRole("radio", { name: /Może edytować/ });
    expect(screen.getByText(/zapisać nową wersję pliku bez konta Nexus/)).toBeTruthy();
    fireEvent.click(edycja);
    fireEvent.click(screen.getByRole("button", { name: /Utwórz link i skopiuj/ }));
    await waitFor(() => expect(wywolania.find((w) => w.metoda === "POST")?.tresc).toMatchObject({ allow_edit: true }));
    expect(await screen.findByText("może edytować")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Kopiuj adres zapisu (WebDAV)" }));
    await waitFor(() =>
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith("https://cloud.example.pl/public.php/dav/files/tok7"),
    );
    fireEvent.click(screen.getByRole("button", { name: "Zmień na podgląd" }));
    await waitFor(() => expect(wywolania.find((w) => w.metoda === "PATCH")?.tresc).toEqual({ allow_edit: false }));
    expect(await screen.findByText("tylko podgląd")).toBeTruthy();
  });

  it("dla folderu opis edycji obejmuje wgrywanie", () => {
    render(<ShareDialog entry={wpis("Projekt", "folder")} onClose={() => undefined} onChanged={() => undefined} />);
    expect(screen.getByText(/wgrywać i usuwać pliki w folderze/)).toBeTruthy();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
