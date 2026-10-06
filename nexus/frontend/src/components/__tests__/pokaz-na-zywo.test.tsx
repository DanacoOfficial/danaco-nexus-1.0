import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AssistantTurn, OdmowaKroku } from "../../api";
import { DostawcaPaneli, adresNaZywo, type OtwieraniePaneli } from "../../shell/panele/kontekstPaneli";
import { AssistantMessage, zapomnijKontoGoscia } from "../Turns";

const me = vi.hoisted(() => vi.fn());
vi.mock("../../api", async (oryginal) => ({ ...(await oryginal<typeof import("../../api")>()), api: { me } }));

function tura(nazwa: string, input?: Record<string, unknown>, data?: OdmowaKroku): AssistantTurn {
  return {
    type: "assistant",
    run_id: "11111111-1111-4111-8111-111111111111",
    items: [{ kind: "tool", tool_use_id: "t1", name: nazwa, status: "done", summary: "Gotowe", files: [], input, data }],
    status: "done",
    error: "",
    created_at: "2026-09-21T06:00:00Z",
  };
}

function panele(): OtwieraniePaneli {
  return { otworzObok: vi.fn(), otworzTutaj: vi.fn(), dolaczDoRozmowy: vi.fn(), wynikiRozmowy: [] };
}

function pokaz(t: AssistantTurn, k: OtwieraniePaneli | null) {
  const wnetrze = <AssistantMessage turn={t} onPreview={() => undefined} />;
  return render(k ? <DostawcaPaneli value={k}>{wnetrze}</DostawcaPaneli> : wnetrze);
}

beforeEach(() => {
  zapomnijKontoGoscia();
  me.mockResolvedValue({ username: "anna" });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Pokaż na żywo", () => {
  it("krok przeglądarki otwiera podgląd na żywo obok rozmowy z adresem strony", async () => {
    const k = panele();
    pokaz(tura("browser_open", { adres: "https://przyklad.pl/oferta" }), k);
    fireEvent.click(await screen.findByRole("button", { name: "Pokaż na żywo" }));
    expect(k.otworzObok).toHaveBeenCalledWith({ rodzaj: "podglad-www", adres: adresNaZywo("https://przyklad.pl/oferta") });
  });

  it("kolejne kroki bez adresu otwierają bieżącą sesję przeglądarki", async () => {
    const k = panele();
    pokaz(tura("browser_click", { co: "Cennik" }), k);
    fireEvent.click(await screen.findByRole("button", { name: "Pokaż na żywo" }));
    expect(k.otworzObok).toHaveBeenCalledWith({ rodzaj: "podglad-www", adres: "na-zywo:" });
  });

  it("inne narzędzia nie mają przycisku", async () => {
    pokaz(tura("web_fetch_page"), panele());
    await screen.findByText("Gotowe");
    expect(screen.queryByRole("button", { name: "Pokaż na żywo" })).toBeNull();
    expect(me).not.toHaveBeenCalled();
  });

  it("poza oknem roboczym przycisku nie ma", async () => {
    pokaz(tura("browser_open", { adres: "https://a.pl" }), null);
    await screen.findByText("Gotowe");
    expect(screen.queryByRole("button", { name: "Pokaż na żywo" })).toBeNull();
  });

  it("konto gościa nie widzi przycisku", async () => {
    me.mockResolvedValue({ username: "gosc", gosc: "1" });
    pokaz(tura("browser_open", { adres: "https://a.pl" }), panele());
    await waitFor(() => expect(me).toHaveBeenCalled());
    await Promise.resolve();
    expect(screen.queryByRole("button", { name: "Pokaż na żywo" })).toBeNull();
  });

  it("nieudane sprawdzenie konta ukrywa przycisk (bezpieczna odmowa)", async () => {
    me.mockRejectedValue(new Error("sieć"));
    pokaz(tura("browser_open", { adres: "https://a.pl" }), panele());
    await waitFor(() => expect(me).toHaveBeenCalled());
    await Promise.resolve();
    expect(screen.queryByRole("button", { name: "Pokaż na żywo" })).toBeNull();
  });
});

describe("Zobacz plany przy kroku odrzuconym dla gościa", () => {
  const odmowa: OdmowaKroku = { kod: "gosc", plany: "/m/plan" };

  it("w oknie roboczym otwiera moduł „Twój plan” w panelu", async () => {
    const k = panele();
    pokaz(tura("browser_open", { adres: "https://a.pl" }, odmowa), k);
    const odnosnik = await screen.findByRole("link", { name: "Zobacz plany" });
    expect(odnosnik.getAttribute("href")).toBe("/m/plan");
    fireEvent.click(odnosnik);
    expect(k.otworzTutaj).toHaveBeenCalledWith({ rodzaj: "modul", modul: "platnosci" });
  });

  it("poza oknem roboczym zostaje zwykły odnośnik do planów", async () => {
    pokaz(tura("browser_click", undefined, odmowa), null);
    const odnosnik = await screen.findByRole("link", { name: "Zobacz plany" });
    expect(odnosnik.getAttribute("href")).toBe("/m/plan");
  });

  it("krok bez odmowy albo inne narzędzie nie ma odnośnika", async () => {
    pokaz(tura("browser_open", { adres: "https://a.pl" }), panele());
    await screen.findByText("Gotowe");
    expect(screen.queryByRole("link", { name: "Zobacz plany" })).toBeNull();
    cleanup();
    pokaz(tura("web_fetch_page", undefined, odmowa), panele());
    await screen.findByText("Gotowe");
    expect(screen.queryByRole("link", { name: "Zobacz plany" })).toBeNull();
  });
});
