// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/pages/site-editor.test.tsx
// Responsibility:   Implements site-editor.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Edytor strony: „Podgląd z inspekcją” otwiera podgląd w drugim panelu okna roboczego;
// poza oknem roboczym zostaje dzisiejszy podgląd w ramce.

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DostawcaPaneli, type OtwieraniePaneli } from "../../shell/panels/context-panels";

const SZKIC = {
  address: "pracownia",
  title: "Pracownia",
  description: "",
  created_at: "",
  updated_at: "",
  published_at: null,
  published_version: null,
  publish_request: null,
  conversation_id: null,
  versions: [],
  public_url: "/s/pracownia/",
  files: [
    { path: "index.html", size: 10, modified: "" },
    { path: "cennik.html", size: 10, modified: "" },
  ],
  preview_url: "/api/strony/pracownia/podglad/tok/",
};

vi.mock("./api", async (oryginal) => ({
  ...(await oryginal<typeof import("./api")>()),
  sitesApi: {
    get: vi.fn(async () => SZKIC),
    conversation: vi.fn(async () => ({ conversation_id: "r1" })),
  },
}));
vi.mock("../_creative/chat-panel", () => ({ ChatPanel: () => <div>rozmowa</div> }));
vi.mock("../_creative/use-conversation", () => ({
  useConversation: () => ({ running: false, detail: null, send: vi.fn() }),
}));

import { SiteEditor } from "./site-editor";

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

function okno(): OtwieraniePaneli {
  return { otworzObok: vi.fn(), otworzTutaj: vi.fn(), dolaczDoRozmowy: vi.fn(), wynikiRozmowy: [] };
}

function edytor(kontekst: OtwieraniePaneli | null) {
  const wnetrze = <SiteEditor address="pracownia" onBack={vi.fn()} openConversation={vi.fn()} />;
  return render(kontekst ? <DostawcaPaneli value={kontekst}>{wnetrze}</DostawcaPaneli> : wnetrze);
}

describe("SiteEditor – podgląd z inspekcją", () => {
  it("przycisk otwiera podgląd strony obok", async () => {
    const kontekst = okno();
    edytor(kontekst);
    const przycisk = await screen.findByRole("button", { name: "Podgląd z inspekcją" });
    await waitFor(() => expect((przycisk as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(przycisk);
    expect(kontekst.otworzObok).toHaveBeenCalledWith({ rodzaj: "preview-www", adres: "/api/strony/pracownia/podglad/tok/" });
  });

  it("zmiana szerokości przy otwartym podglądzie odświeża panel z wybranym urządzeniem", async () => {
    const kontekst = okno();
    edytor(kontekst);
    const przycisk = await screen.findByRole("button", { name: "Podgląd z inspekcją" });
    await waitFor(() => expect((przycisk as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("radio", { name: /Telefon/ }));
    expect(kontekst.otworzObok).not.toHaveBeenCalled();
    fireEvent.click(przycisk);
    fireEvent.click(screen.getByRole("radio", { name: /Tablet/ }));
    expect(kontekst.otworzObok).toHaveBeenLastCalledWith({
      rodzaj: "preview-www",
      adres: "/api/strony/pracownia/podglad/tok/?urzadzenie=tablet",
    });
  });

  it("po zamknięciu panelu podglądu zmiana szerokości nie otwiera go ponownie", async () => {
    const kontekst = okno();
    const otwarty = [{ rodzaj: "preview-www" as const, adres: "/api/strony/pracownia/podglad/tok/" }];
    const wnetrze = <SiteEditor address="pracownia" onBack={vi.fn()} openConversation={vi.fn()} />;
    const { rerender } = render(<DostawcaPaneli value={{ ...kontekst, otwartePanele: [] }}>{wnetrze}</DostawcaPaneli>);
    const przycisk = await screen.findByRole("button", { name: "Podgląd z inspekcją" });
    await waitFor(() => expect((przycisk as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(przycisk);
    rerender(<DostawcaPaneli value={{ ...kontekst, otwartePanele: otwarty }}>{wnetrze}</DostawcaPaneli>);
    fireEvent.click(screen.getByRole("radio", { name: /Tablet/ }));
    expect(kontekst.otworzObok).toHaveBeenCalledTimes(2);
    rerender(<DostawcaPaneli value={{ ...kontekst, otwartePanele: [] }}>{wnetrze}</DostawcaPaneli>);
    fireEvent.click(screen.getByRole("radio", { name: /Telefon/ }));
    expect(kontekst.otworzObok).toHaveBeenCalledTimes(2);
  });

  it("poza oknem roboczym nie ma przycisku, a podgląd jest w ramce", async () => {
    edytor(null);
    expect(await screen.findByTitle("Podgląd strony Pracownia")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Podgląd z inspekcją" })).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
