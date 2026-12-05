// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/names-and-descriptions.test.tsx
// Responsibility:   Implements names-and-descriptions.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Ujednolicone nazwy i opisy: jedna nazwa na moduł, polskie nazwy kolekcji,
// jeden opis kolejki, „Wyloguj” w Ustawieniach.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const wywolania: Array<{ metoda: string; adres: string }> = [];

vi.mock("../api", async (oryginal) => {
  const rzeczywisty = await oryginal<typeof import("../api")>();
  return {
    ...rzeczywisty,
    apiRequest: vi.fn(async (metoda: string, adres: string) => {
      wywolania.push({ metoda, adres });
      if (adres === "/api/account") return { email: "ala@example.pl", name: "Ala", company: "", gosc: false, wlasne_konto: true, adres_potwierdzony: true, plan: "osobisty" };
      if (adres === "/api/account/sessions") return [];
      if (adres === "/api/news") return { pozycje: [], wszystkich: 0, wydanie: "" };
      return {};
    }),
    api: {
      ...rzeczywisty.api,
      logout: vi.fn(async () => {
        wywolania.push({ metoda: "POST", adres: "/api/auth/logout" });
        return { ok: true };
      }),
      voiceConfig: vi.fn(async () => {
        throw new Error("brak głosu w teście");
      }),
    },
  };
});

import { MODULES } from "../modules/registry";
import { nazwaKolekcji, czyKolekcjaBadan } from "../modules/research/api";
import { opisKolejki } from "../modules/agents";

beforeEach(() => {
  wywolania.length = 0;
});
afterEach(cleanup);

const nazwa = (id: string) => MODULES.find((modul) => modul.id === id)?.label;

describe("jedna nazwa na moduł", () => {
  it("Ustawienia odsyłają do modułów pod ich własnymi nazwami", async () => {
    const { module: ustawienia } = await import("../modules/settings");
    render(<ustawienia.Page openConversation={vi.fn()} openModule={vi.fn()} openChat={vi.fn()} />);

    const sekcja = (await screen.findByText("Pozostałe ustawienia")).closest("section") as HTMLElement;
    for (const id of ["poczta", "urzadzenia", "platnosci", "cloud"]) {
      expect(within(sekcja).getByText(nazwa(id) as string), id).toBeTruthy();
    }
    expect(within(sekcja).queryByText("Skrzynki pocztowe")).toBeNull();
    expect(within(sekcja).queryByText("Plan i dostęp")).toBeNull();
    expect(within(sekcja).queryByText("Chmura osobista")).toBeNull();
  });

  it("Narzędzia mają nagłówek równy nazwie modułu", async () => {
    const { module: narzedzia } = await import("../modules/capabilities");
    render(<narzedzia.Page openConversation={vi.fn()} openModule={vi.fn()} openChat={vi.fn()} />);

    expect(narzedzia.label).toBe("Narzędzia");
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe("Narzędzia");
  });
});

describe("Wyloguj w Ustawieniach", () => {
  it("kończy sesję na serwerze i wraca do logowania", async () => {
    const przejdz = vi.fn();
    const oryginal = window.location;
    Object.defineProperty(window, "location", { configurable: true, value: { ...oryginal, assign: przejdz } });
    try {
      const { module: ustawienia } = await import("../modules/settings");
      render(<ustawienia.Page openConversation={vi.fn()} openModule={vi.fn()} openChat={vi.fn()} />);

      fireEvent.click(await screen.findByRole("button", { name: "Wyloguj" }));

      // Stan w formie bezosobowej, nie „Wylogowuję…”.
      expect(await screen.findByText("Wylogowywanie…")).toBeTruthy();
      await waitFor(() => expect(przejdz).toHaveBeenCalledWith("/zaloguj"));
      expect(wywolania).toContainEqual({ metoda: "POST", adres: "/api/auth/logout" });
    } finally {
      Object.defineProperty(window, "location", { configurable: true, value: oryginal });
    }
  });
});

describe("polskie nazwy kolekcji", () => {
  it("domyślna kolekcja badań ma polską nazwę, reszta bez zmian", () => {
    expect(nazwaKolekcji("Research")).toBe("Badania");
    expect(nazwaKolekcji("Badania")).toBe("Badania");
    expect(nazwaKolekcji("Umowy")).toBe("Umowy");
    expect(czyKolekcjaBadan("Research")).toBe(true);
    expect(czyKolekcjaBadan("Badania")).toBe(true);
    expect(czyKolekcjaBadan("Nauka")).toBe(false);
  });
});

describe("jeden opis kolejki", () => {
  it("nagłówek Agentów podaje liczbę zadań konta, które czekają, tym samym zdaniem", async () => {
    const zadanie = (id: string, status: string) => ({
      id, conversation_id: `r-${id}`, title: `Zadanie ${id}`, mode: "chat", workspace: "", status, error: "",
      created_at: "2026-09-30T10:00:00Z", started_at: null, finished_at: null, usage: {}, tools_total: 0,
      tools_running: 0, agents: [], activity: "",
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const dane = url.includes("/tasks")
          ? { active: [zadanie("1", "running"), zadanie("2", "queued"), zadanie("3", "queued")], finished: [], config: { concurrency: 4, queued: 17, subagents: true, max_subagents: 8, web_tools: true } }
          : [];
        return new Response(JSON.stringify(dane), { status: 200 });
      }),
    );
    const { module: agenci } = await import("../modules/agents");
    render(<agenci.Page openConversation={vi.fn()} openModule={vi.fn()} openChat={vi.fn()} />);

    // Podpis nagłówka modułu występuje w dwóch wariantach szerokości (od sm i na telefonie).
    const [opis] = await screen.findAllByText(/Pracuje 1 z 4 miejsc/);
    // Liczba pochodzi z zadań tego konta (2), nie z ogólnego licznika serwera (17).
    expect(opis.textContent).toContain("Twoje zadania w kolejce: 2.");
    expect(opis.textContent).not.toContain("17");
    vi.unstubAllGlobals();
  });

  it("zdanie o kolejce brzmi tak samo wszędzie", () => {
    expect(opisKolejki(3)).toBe("Twoje zadania w kolejce: 3.");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
