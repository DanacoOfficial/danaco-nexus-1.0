// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/studio-preview/preview-studio.test.tsx
// Responsibility:   Implements preview-studio.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PodgladStudia } from "./preview-studio";
import type { PiaskownicaStudia } from "./channel-studio";
import * as kanal from "./channel-studio";

interface AtrapaRfb {
  cel: HTMLElement;
  adres: string;
  opcje: { credentials?: { password?: string }; wsProtocols?: string[] };
  viewOnly: boolean;
  scaleViewport: boolean;
  disconnect: ReturnType<typeof vi.fn>;
  zdarzenia: Map<string, () => void>;
}

const polaczenia: AtrapaRfb[] = [];

vi.mock("@novnc/novnc", () => ({
  default: class {
    cel: HTMLElement;
    adres: string;
    opcje: AtrapaRfb["opcje"];
    viewOnly = false;
    scaleViewport = false;
    disconnect = vi.fn();
    zdarzenia = new Map<string, () => void>();
    constructor(cel: HTMLElement, adres: string, opcje: AtrapaRfb["opcje"]) {
      this.cel = cel;
      this.adres = adres;
      this.opcje = opcje;
      polaczenia.push(this as unknown as AtrapaRfb);
    }
    addEventListener(nazwa: string, uchwyt: () => void) {
      this.zdarzenia.set(nazwa, uchwyt);
    }
  },
}));

const GRAFIKA: PiaskownicaStudia = {
  rozmowa: "11111111-2222-4333-8444-555555555555",
  rodzaj: "graphics",
  opis: "grafika i strony",
  profil: "grafika",
  profile: ["grafika", "strony"],
};
const FILM: PiaskownicaStudia = { ...GRAFIKA, rodzaj: "video", opis: "film", profil: "wideo", profile: ["wideo"] };

beforeEach(() => {
  polaczenia.length = 0;
  vi.spyOn(kanal, "pobierzHaslo").mockResolvedValue("haslo-vnc");
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("PodgladStudia", () => {
  it("bez piaskownicy tłumaczy, kiedy się pojawi", async () => {
    vi.spyOn(kanal, "pobierzPiaskownice").mockResolvedValue([]);
    render(<PodgladStudia odswiezanieMs={60_000} />);
    expect(await screen.findByText("Nie masz teraz otwartej piaskownicy studia.")).toBeTruthy();
    expect(polaczenia).toHaveLength(0);
  });

  it("niedostępne studio daje czytelny komunikat zamiast surowego błędu", async () => {
    vi.spyOn(kanal, "pobierzPiaskownice").mockRejectedValue(new Error("503 /run/test-environments/api.sock"));
    render(<PodgladStudia odswiezanieMs={60_000} />);
    expect(await screen.findByText("Studio projektowe jest chwilowo niedostępne.")).toBeTruthy();
    expect(screen.queryByText(/environments-broker/)).toBeNull();
  });

  it("łączy się z ekranem tylko do oglądania, z hasłem i strumieniem tej witryny", async () => {
    vi.spyOn(kanal, "pobierzPiaskownice").mockResolvedValue([GRAFIKA]);
    render(<PodgladStudia odswiezanieMs={60_000} />);
    await waitFor(() => expect(polaczenia).toHaveLength(1));
    const rfb = polaczenia[0]!;
    expect(rfb.adres).toBe(kanal.adresStrumienia(GRAFIKA));
    expect(rfb.opcje.credentials?.password).toBe("haslo-vnc");
    expect(rfb.opcje.wsProtocols).toEqual(["binary"]);
    expect(rfb.viewOnly).toBe(true);
    expect(rfb.scaleViewport).toBe(true);
    expect(screen.getByText("Łączenie z ekranem piaskownicy…")).toBeTruthy();
    act(() => rfb.zdarzenia.get("connect")?.());
    expect(await screen.findByText("Ekran piaskownicy na żywo")).toBeTruthy();
  });

  it("po zerwaniu połączenia pozwala połączyć się ponownie", async () => {
    vi.spyOn(kanal, "pobierzPiaskownice").mockResolvedValue([GRAFIKA]);
    render(<PodgladStudia odswiezanieMs={60_000} />);
    await waitFor(() => expect(polaczenia).toHaveLength(1));
    act(() => polaczenia[0]!.zdarzenia.get("connect")?.());
    act(() => polaczenia[0]!.zdarzenia.get("disconnect")?.());
    fireEvent.click(await screen.findByRole("button", { name: "Połącz ponownie" }));
    await waitFor(() => expect(polaczenia).toHaveLength(2));
    expect(polaczenia[0]!.disconnect).toHaveBeenCalled();
  });

  it("brak hasła z serwera to błąd połączenia, nie pusty ekran", async () => {
    vi.spyOn(kanal, "pobierzPiaskownice").mockResolvedValue([GRAFIKA]);
    vi.spyOn(kanal, "pobierzHaslo").mockRejectedValue(new Error("404"));
    render(<PodgladStudia odswiezanieMs={60_000} />);
    expect(await screen.findByText("Nie udało się połączyć z ekranem piaskownicy.")).toBeTruthy();
    expect(polaczenia).toHaveLength(0);
  });

  it("przy kilku piaskownicach pokazuje karty i przełącza ekran", async () => {
    vi.spyOn(kanal, "pobierzPiaskownice").mockResolvedValue([GRAFIKA, FILM]);
    render(<PodgladStudia odswiezanieMs={60_000} />);
    await waitFor(() => expect(polaczenia).toHaveLength(1));
    expect(polaczenia[0]!.adres).toContain("/piaskownice/graphics/ws");
    fireEvent.click(screen.getByRole("button", { name: "wideo" }));
    await waitFor(() => expect(polaczenia).toHaveLength(2));
    expect(polaczenia[1]!.adres).toContain("/piaskownice/video/ws");
    expect(polaczenia[0]!.disconnect).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "wideo" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("odmontowanie rozłącza ekran", async () => {
    vi.spyOn(kanal, "pobierzPiaskownice").mockResolvedValue([GRAFIKA]);
    const { unmount } = render(<PodgladStudia odswiezanieMs={60_000} />);
    await waitFor(() => expect(polaczenia).toHaveLength(1));
    unmount();
    expect(polaczenia[0]!.disconnect).toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
