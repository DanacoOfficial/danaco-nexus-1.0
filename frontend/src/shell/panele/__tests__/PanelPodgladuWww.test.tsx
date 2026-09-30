// Panel „podglad-www”: adres strony własnej otwiera podgląd z inspekcją, a wybrany element trafia do rozmowy.

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DolaczenieDoRozmowy } from "../../../components/podglad-www/typy";
import { DostawcaPaneli, type OtwieraniePaneli } from "../kontekstPaneli";

const podglad = vi.hoisted(() => ({
  props: [] as { korzen?: string; sciezka?: string; naDolaczDoRozmowy?: (d: DolaczenieDoRozmowy) => void }[],
}));

vi.mock("../../../components/podglad-www/PodgladWww", () => ({
  PodgladWww: (props: { korzen?: string; sciezka?: string; naDolaczDoRozmowy?: (d: DolaczenieDoRozmowy) => void }) => {
    podglad.props.push(props);
    return (
      <button type="button" onClick={() => props.naDolaczDoRozmowy?.({ opis: "Popraw ten element", selektor: "h1", html: "<h1>A</h1>" })}>
        Popraw
      </button>
    );
  },
}));

const naZywo = vi.hoisted(() => ({ props: [] as { adresPoczatkowy?: string }[] }));

vi.mock("../../../components/podglad-www/PrzegladarkaNaZywo", () => ({
  PrzegladarkaNaZywo: (props: { adresPoczatkowy?: string }) => {
    naZywo.props.push(props);
    return <section aria-label="Przeglądarka na żywo" />;
  },
}));

import { PanelPodgladuWww } from "../PanelPodgladuWww";

afterEach(() => {
  cleanup();
  podglad.props.length = 0;
  naZywo.props.length = 0;
  vi.unstubAllGlobals();
});

function kontekst(dolacz = vi.fn()): OtwieraniePaneli {
  return { otworzObok: vi.fn(), otworzTutaj: vi.fn(), dolaczDoRozmowy: dolacz, wynikiRozmowy: [] };
}

describe("PanelPodgladuWww", () => {
  it("adres szkicu strony otwiera podgląd z korzeniem i ścieżką", () => {
    render(<PanelPodgladuWww zawartosc={{ rodzaj: "podglad-www", adres: "/api/strony/pracownia/podglad/tok/cennik.html" }} />);
    expect(podglad.props.at(-1)).toMatchObject({ korzen: "/api/strony/pracownia/podglad/tok/", sciezka: "cennik.html" });
  });

  it("zaznaczony element trafia do rozmowy w oknie", () => {
    const dolacz = vi.fn();
    render(
      <DostawcaPaneli value={kontekst(dolacz)}>
        <PanelPodgladuWww zawartosc={{ rodzaj: "podglad-www", adres: "/api/strony/x/podglad/tok/" }} />
      </DostawcaPaneli>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Popraw" }));
    expect(dolacz).toHaveBeenCalledWith("Popraw ten element\nSelektor: `h1`\n```html\n<h1>A</h1>\n```");
  });

  it("adres projektu Kodu z sesją zamienia na adres z podpisem", async () => {
    const pobierz = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ adres: "/api/kod/podglad/tok/sklep/" }) });
    vi.stubGlobal("fetch", pobierz);
    render(<PanelPodgladuWww zawartosc={{ rodzaj: "podglad-www", adres: "/api/kod/projekty/sklep/podglad/index.html" }} />);
    expect(screen.getByText("Wczytywanie podglądu…")).toBeTruthy();
    await waitFor(() => expect(podglad.props.at(-1)).toMatchObject({ korzen: "/api/kod/podglad/tok/sklep/", sciezka: "index.html" }));
    expect(pobierz.mock.calls[0]?.[0]).toBe("/api/kod/projekty/sklep/podglad-adres");
  });

  it("obcy adres nie otwiera ramki", () => {
    render(<PanelPodgladuWww zawartosc={{ rodzaj: "podglad-www", adres: "https://example.com/" }} />);
    expect(screen.getByText(/nie jest stroną z projektu/)).toBeTruthy();
    expect(podglad.props).toHaveLength(0);
  });

  it("adres z przedrostkiem na-zywo: otwiera przeglądarkę na żywo, nie podgląd strony", () => {
    render(<PanelPodgladuWww zawartosc={{ rodzaj: "podglad-www", adres: "na-zywo:https://przyklad.pl/" }} />);
    expect(screen.getByRole("region", { name: "Przeglądarka na żywo" })).toBeTruthy();
    expect(naZywo.props.at(-1)).toEqual({ adresPoczatkowy: "https://przyklad.pl/", renderujNarzedzia: expect.any(Function) });
    expect(podglad.props).toHaveLength(0);
  });

  it("sam przedrostek oznacza bieżącą sesję przeglądarki konta", () => {
    render(<PanelPodgladuWww zawartosc={{ rodzaj: "podglad-www", adres: "na-zywo:" }} />);
    expect(naZywo.props.at(-1)?.adresPoczatkowy).toBeUndefined();
  });
});
