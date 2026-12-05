// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/lost-preview.test.tsx
// Responsibility:   Implements lost-preview.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Utrata podglądu zadania: gdy strumień zdarzeń padnie na dobre, każdy z czterech śledzących
// (czat, rozmowa modułu twórczego, sesja modułu Kod, raport Badań) mówi o tym wprost i wczytuje stan
// z serwera — bez ponownego śledzenia, które przy 404 padłoby od razu znowu.

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setDeviceToken, UTRACONO_PODGLAD } from "../api";
import { useConversation } from "../modules/_creative/use-conversation";
import { SesjaKodu } from "../modules/code/session-code";
import { ReportView } from "../modules/research/report-view";
import { useChat } from "../shell/use-chat";

const json = (dane: unknown, status = 200) =>
  new Response(JSON.stringify(dane), { status, headers: { "Content-Type": "application/json" } });

const ROZMOWA = { id: "c1", title: "Rozmowa", turns: [], files: [], active_run: { id: "r1", status: "running" } };

/** Atrapa API: strumień zdarzeń zadania odpowiada podanym statusem, reszta z `odpowiedzi`. */
function atrapa(statusStrumienia: number, odpowiedzi: (adres: string) => Response) {
  const adresy: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (adres: string) => {
      adresy.push(adres);
      if (adres.startsWith("/api/runs/")) return new Response("", { status: statusStrumienia });
      return odpowiedzi(adres);
    }),
  );
  return adresy;
}

const liczba = (adresy: string[], poczatek: string) => adresy.filter((adres) => adres.startsWith(poczatek)).length;

function SondaTworcza({ id }: { id: string }) {
  const stan = useConversation(id);
  return (
    <div>
      <p data-testid="blad">{stan.error}</p>
      <p data-testid="trwa">{stan.running ? "tak" : "nie"}</p>
    </div>
  );
}

function SondaCzatu({ id, onUnauthorized }: { id: string; onUnauthorized: () => void }) {
  const czat = useChat({ onUnauthorized });
  const { open } = czat;
  useEffect(() => open(id), [open, id]);
  return (
    <div>
      <p data-testid="blad">{czat.error}</p>
      <p data-testid="trwa">{czat.activeRun ?? "nie"}</p>
    </div>
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("utracony podgląd zadania", () => {
  it("rozmowa modułu twórczego — strumień 404: komunikat, stan z serwera, bez nowego strumienia", async () => {
    setDeviceToken(null);
    const adresy = atrapa(404, () => json(ROZMOWA));
    render(<SondaTworcza id="c1" />);
    await waitFor(() => expect(screen.getByTestId("blad").textContent).toBe(UTRACONO_PODGLAD));
    expect(UTRACONO_PODGLAD).toContain("Utracono podgląd");
    expect(screen.getByTestId("trwa").textContent).toBe("nie");
    await waitFor(() => expect(liczba(adresy, "/api/conversations/")).toBe(2));
    expect(liczba(adresy, "/api/runs/")).toBe(1);
  });

  it("czat — strumień 404: komunikat i stan rozmowy z serwera bez ponownego śledzenia", async () => {
    setDeviceToken(null);
    const adresy = atrapa(404, (adres) => (adres === "/api/conversations" ? json([]) : json(ROZMOWA)));
    const onUnauthorized = vi.fn();
    render(<SondaCzatu id="c1" onUnauthorized={onUnauthorized} />);
    await waitFor(() => expect(screen.getByTestId("blad").textContent).toBe(UTRACONO_PODGLAD));
    expect(screen.getByTestId("trwa").textContent).toBe("nie");
    await waitFor(() => expect(liczba(adresy, "/api/conversations/c1")).toBe(2));
    expect(liczba(adresy, "/api/runs/")).toBe(1);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it("czat — strumień 401: sesja wygasła, zamiast komunikatu logowanie", async () => {
    setDeviceToken(null);
    atrapa(401, (adres) => (adres === "/api/conversations" ? json([]) : json(ROZMOWA)));
    const onUnauthorized = vi.fn();
    render(<SondaCzatu id="c1" onUnauthorized={onUnauthorized} />);
    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    expect(screen.getByTestId("blad").textContent).toBe("");
  });

  it("sesja modułu Kod — strumień 404: komunikat i przebieg sesji z serwera", async () => {
    setDeviceToken(null);
    // jsdom nie przewija; sesja przewija się do ostatniej wiadomości.
    Element.prototype.scrollIntoView ??= () => undefined;
    const adresy = atrapa(404, (adres) =>
      adres.endsWith("/conversations") ? json([{ id: "c1", title: "Sesja", updated_at: "", active: true }]) : json(ROZMOWA),
    );
    render(<SesjaKodu project="projekt" onRunFinished={() => undefined} openConversation={() => undefined} />);
    expect(await screen.findByText(UTRACONO_PODGLAD)).toBeTruthy();
    await waitFor(() => expect(liczba(adresy, "/api/conversations/c1")).toBe(2));
    expect(liczba(adresy, "/api/runs/")).toBe(1);
  });

  it("raport Badań — strumień 404: komunikat i raport z serwera", async () => {
    setDeviceToken(null);
    const raport = {
      id: "b1",
      conversation_id: "c1",
      kind: "deep",
      question: "Czy pompa ciepła się opłaca?",
      depth: "quick",
      collection_id: null,
      title: "Badanie",
      status: "running",
      run_id: "r1",
      error: "",
      created_at: "2026-09-19T10:00:00+00:00",
      active: true,
      report: "",
    };
    const adresy = atrapa(404, () => json(raport));
    render(
      <ReportView
        reportId="b1"
        collections={[]}
        openConversation={() => undefined}
        onChanged={() => undefined}
        onDeleted={() => undefined}
      />,
    );
    expect(await screen.findByText(UTRACONO_PODGLAD)).toBeTruthy();
    await waitFor(() => expect(liczba(adresy, "/api/research/research/b1")).toBe(2));
    expect(liczba(adresy, "/api/runs/")).toBe(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
