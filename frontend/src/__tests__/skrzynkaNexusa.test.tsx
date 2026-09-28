import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nazwaZWpisu, rozmiar, type SkrzynkaNexusa as Skrzynka, type StanSkrzynek } from "../modules/poczta/api";
import { SkrzynkaNexusa } from "../modules/poczta/SkrzynkaNexusa";
import { UstawieniaKonta } from "../modules/poczta/UstawieniaKonta";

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
  usuniecie_at: null,
  uzyte_bajty: 300 * 1024 * 1024,
  limit_bajtow: 2048 * 1024 * 1024,
  pomiar_at: "2026-09-28T10:00:00+00:00",
  eksport_zlecony_at: null,
  eksport_at: null,
  eksport_plik_id: null,
  hasla_aplikacji: [],
};

function stan(zmiany: Partial<StanSkrzynek> = {}): StanSkrzynek {
  return {
    wlaczone: true,
    dostepne: true,
    mozna_zalozyc: true,
    powod: "",
    domena: "nexus.mail.pl",
    limit: 10,
    plan: "Pro",
    przestrzen_bajtow: 2048 * 1024 * 1024,
    propozycja: "anna.kowalska",
    serwer: { host: "mail.danaco-nexus.pl", imap_port: 993, smtp_port: 465 },
    skrzynki: [],
    ...zmiany,
  };
}

function json(dane: unknown, status = 200): Response {
  return new Response(JSON.stringify(dane), { status });
}

describe("Skrzynka w Nexusie", () => {
  it("nazwa z wpisu i rozmiar", () => {
    expect(nazwaZWpisu("  Jan.Nowak@NEXUS.MAIL.PL ", "nexus.mail.pl")).toBe("jan.nowak");
    expect(nazwaZWpisu("jan@nexus.pl", "nexus.mail.pl")).toBe("jan@nexus.pl");
    expect(rozmiar(300 * 1024 * 1024)).toBe("300 MB");
    expect(rozmiar(1536 * 1024 * 1024)).toBe("1,5 GB");
  });

  it("bez serwera poczty na instalacji sekcji nie ma", async () => {
    const fetchMock = vi.fn(async () => json(stan({ wlaczone: false, dostepne: false, mozna_zalozyc: false })));
    vi.stubGlobal("fetch", fetchMock);
    const { container } = render(<SkrzynkaNexusa onZmiana={() => undefined} />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(container.textContent).toBe("");
  });

  it("pokazuje pełny adres przy zakładaniu i ostrzega przed nexus.pl", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.includes("/sprawdz")
          ? json({ nazwa: "anna.kowalska", adres: SKRZYNKA.adres, wolny: true, powod: "", propozycje: [] })
          : json(stan()),
      ),
    );
    render(<SkrzynkaNexusa onZmiana={() => undefined} />);

    await waitFor(() => expect(screen.getByText("anna.kowalska@nexus.mail.pl")).toBeTruthy());
    expect(screen.getByText(/nie na @nexus\.pl/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Nazwa skrzynki/), { target: { value: "anna@nexus.pl" } });
    expect(screen.getByText(/to domena innej firmy/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Załóż skrzynkę" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("po założeniu wita pełnym adresem z przyciskiem „Kopiuj”", async () => {
    const skopiowane: string[] = [];
    vi.stubGlobal("navigator", { clipboard: { writeText: async (tekst: string) => void skopiowane.push(tekst) } });
    let zalozona = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.includes("/sprawdz")) return json({ nazwa: "anna.kowalska", adres: SKRZYNKA.adres, wolny: true, powod: "", propozycje: [] });
        if (init?.method === "POST") {
          zalozona = true;
          return json({ skrzynka: SKRZYNKA }, 201);
        }
        return json(stan(zalozona ? { skrzynki: [SKRZYNKA], mozna_zalozyc: false, powod: "Plan Osobisty obejmuje 1 skrzynkę — wszystkie są już założone." } : {}));
      }),
    );
    const onZmiana = vi.fn();
    render(<SkrzynkaNexusa onZmiana={onZmiana} />);

    const przycisk = await screen.findByRole("button", { name: "Załóż skrzynkę" });
    await waitFor(() => expect((przycisk as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(przycisk);

    await waitFor(() => expect(screen.getByText("Skrzynka działa. Twój adres:")).toBeTruthy());
    expect(onZmiana).toHaveBeenCalled();
    const kopiuj = await screen.findAllByRole("button", { name: `Kopiuj adres ${SKRZYNKA.adres}` });
    fireEvent.click(kopiuj[0]);
    await waitFor(() => expect(skopiowane).toEqual([SKRZYNKA.adres]));
    await waitFor(() => expect(screen.getByText(/obejmuje 1 skrzynkę/)).toBeTruthy());
  });

  it("wstrzymana skrzynka mówi, do kiedy można odzyskać pocztę", async () => {
    const wstrzymana: Skrzynka = {
      ...SKRZYNKA,
      stan: "wstrzymana",
      wstrzymana_at: "2026-09-01T10:00:00+00:00",
      usuniecie_at: "2026-10-01T10:00:00+00:00",
    };
    vi.stubGlobal("fetch", vi.fn(async () => json(stan({ skrzynki: [wstrzymana], mozna_zalozyc: false }))));
    render(<SkrzynkaNexusa onZmiana={() => undefined} />);

    await waitFor(() => expect(screen.getByText(/Wstrzymana: plan nie obejmuje skrzynki/)).toBeTruthy());
    expect(screen.getByText(/1 października 2026/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Eksportuj pocztę do Plików" })).toBeTruthy();
  });

  it("skrzynki Nexusa nie da się odłączyć jak zwykłego konta", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(stan({ skrzynki: [SKRZYNKA], mozna_zalozyc: false }))));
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
