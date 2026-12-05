// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/mailbox-nexus.test.tsx
// Responsibility:   Implements mailbox-nexus.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { rozmiar, type SkrzynkaNexusa as Skrzynka, type StanSkrzynek } from "../modules/mail/api";
import { SkrzynkaNexusa } from "../modules/mail/mailbox-nexus";
import { UstawieniaKonta } from "../modules/mail/settings-accounts";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const SKRZYNKA: Skrzynka = {
  id: "s1",
  adres: "anna.kowalska@nexus.mail.pl",
  stan: "czynna",
  utworzona_at: "2026-09-28T10:00:00+00:00",
  wstrzymana_at: null,
  uzyte_bajty: 300 * 1024 * 1024,
  limit_bajtow: 0,
  pomiar_at: "2026-09-28T10:00:00+00:00",
  eksport_zlecony_at: null,
  eksport_at: null,
  eksport_plik_id: null,
  hasla_aplikacji: [],
};

function stan(zmiany: Partial<StanSkrzynek> = {}): StanSkrzynek {
  return {
    wlaczone: true,
    dostepne: false,
    domena: "nexus.mail.pl",
    skrzynka_konta: {
      adres: "anna.kowalska@nexus.mail.pl",
      w_domenie_nexusa: true,
      panel_url: "https://home.example/account",
    },
    serwer: { host: "mail.danaco-nexus.pl", imap_port: 993, smtp_port: 465 },
    skrzynki: [],
    ...zmiany,
  };
}

function json(dane: unknown, status = 200): Response {
  return new Response(JSON.stringify(dane), { status });
}

describe("Skrzynka w Nexusie", () => {
  it("rozmiar w czytelnej postaci", () => {
    expect(rozmiar(300 * 1024 * 1024)).toBe("300 MB");
    expect(rozmiar(1536 * 1024 * 1024)).toBe("1,5 GB");
  });

  it("bez adresu konta i bez skrzynek sekcji nie ma", async () => {
    const fetchMock = vi.fn(async () =>
      json(stan({ wlaczone: false, skrzynka_konta: { adres: "", w_domenie_nexusa: false, panel_url: "" } })),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { container } = render(<SkrzynkaNexusa onZmiana={() => undefined} />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(container.textContent).toBe("");
  });

  it("odsyła do skrzynki konta Nexus Home, ostrzega przed nexus.pl i nie pozwala zakładać skrzynek", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(stan())));
    render(<SkrzynkaNexusa onZmiana={() => undefined} />);

    await waitFor(() => expect(screen.getByText("Twoja skrzynka to adres konta Nexus Home:")).toBeTruthy());
    expect(screen.getByText("anna.kowalska@nexus.mail.pl")).toBeTruthy();
    expect(screen.getByText(/nie na @nexus\.pl/)).toBeTruthy();
    const odnosnik = screen.getByRole("link", { name: "Otwórz konto Nexus Home" }) as HTMLAnchorElement;
    expect(odnosnik.href).toBe("https://home.example/account");
    expect(screen.queryByRole("button", { name: "Załóż skrzynkę" })).toBeNull();
    expect(screen.queryByLabelText(/Nazwa skrzynki/)).toBeNull();
  });

  it("adres konta poza domeną Nexusa też jest pokazany, bez ostrzeżenia o nexus.pl", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json(stan({ skrzynka_konta: { adres: "jan@example.com", w_domenie_nexusa: false, panel_url: "" } })),
      ),
    );
    render(<SkrzynkaNexusa onZmiana={() => undefined} />);

    await waitFor(() => expect(screen.getByText("jan@example.com")).toBeTruthy());
    expect(screen.queryByText(/nie na @nexus\.pl/)).toBeNull();
    expect(screen.queryByRole("link", { name: "Otwórz konto Nexus Home" })).toBeNull();
  });

  it("starsza skrzynka Nexusa zostaje do obsługi: kopiowanie adresu, hasła, eksport", async () => {
    const skopiowane: string[] = [];
    vi.stubGlobal("navigator", { clipboard: { writeText: async (tekst: string) => void skopiowane.push(tekst) } });
    vi.stubGlobal("fetch", vi.fn(async () => json(stan({ dostepne: true, skrzynki: [SKRZYNKA] }))));
    render(<SkrzynkaNexusa onZmiana={() => undefined} />);

    const kopiuj = await screen.findAllByRole("button", { name: `Kopiuj adres ${SKRZYNKA.adres}` });
    fireEvent.click(kopiuj[0]);
    await waitFor(() => expect(skopiowane).toEqual([SKRZYNKA.adres]));
    expect(screen.getByRole("button", { name: "Eksportuj pocztę do Plików" })).toBeTruthy();
  });

  it("skrzynka wstrzymana dawnym uzgodnieniem mówi, że wróci, i nie podaje terminu usunięcia", async () => {
    const wstrzymana: Skrzynka = { ...SKRZYNKA, stan: "wstrzymana", wstrzymana_at: "2026-09-01T10:00:00+00:00" };
    vi.stubGlobal("fetch", vi.fn(async () => json(stan({ dostepne: true, skrzynki: [wstrzymana] }))));
    render(<SkrzynkaNexusa onZmiana={() => undefined} />);

    await waitFor(() => expect(screen.getByText(/Wstrzymana wcześniej/)).toBeTruthy());
    expect(screen.queryByText(/zostanie usunięta/)).toBeNull();
    expect(screen.getByRole("button", { name: "Eksportuj pocztę do Plików" })).toBeTruthy();
  });

  it("zajętość poczty nie jest pokazywana jako część przestrzeni na pliki", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(stan({ dostepne: true, skrzynki: [SKRZYNKA] }))));
    render(<SkrzynkaNexusa onZmiana={() => undefined} />);

    await waitFor(() => expect(screen.getByText(/nie wlicza się do przestrzeni na pliki/)).toBeTruthy());
    expect(screen.queryByText(/przestrzeni konta\./)).toBeNull();
  });

  it("skrzynki Nexusa nie da się odłączyć jak zwykłego konta", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(stan({ dostepne: true, skrzynki: [SKRZYNKA] }))));
    render(
      <UstawieniaKonta
        konta={[
          { id: SKRZYNKA.adres, address: SKRZYNKA.adres, name: "", label: SKRZYNKA.adres, signature: false, zrodlo: "nexus" },
          { id: "jan@firma.pl", address: "jan@firma.pl", name: "", label: "jan@firma.pl", signature: false },
        ]}
        onZmiana={() => undefined}
      />,
    );

    await waitFor(() => expect(screen.getByText("Skrzynka w Nexusie")).toBeTruthy());
    expect(screen.getAllByRole("button", { name: "Odłącz" })).toHaveLength(1);
    expect(screen.getByText("Skrzynka Nexusa")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: `Kopiuj adres ${SKRZYNKA.adres}` }).length).toBeGreaterThan(0);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
