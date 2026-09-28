import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SiteList } from "./SiteList";

// Ścieżki w nowym układzie programów (zasoby/web/…) — frontend bierze je z serwera, nie składa sam.
const PRESET = "/danaco/programy/zasoby/web/kit/presets/law-firm";
const SZABLON = "/danaco/programy/zasoby/web/kolekcja/szablony/astro-kancelaria";

const KATALOG = {
  dostepny: true,
  presety: [{ preset: "law-firm", nazwa: "Kancelaria prawna", opis: "", sciezka: PRESET }],
  motywy: [],
  szablony: [
    { id: "astro-kancelaria", nazwa: "Kancelaria Astro", charakter: [], podstrony: 5, licencja: "MIT", sciezka: SZABLON },
  ],
};

function serwer() {
  return vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/strony/kit") return new Response(JSON.stringify(KATALOG), { status: 200 });
    if (url === "/api/strony" && init?.method === "POST") {
      const { title } = JSON.parse(String(init.body)) as { title: string };
      return new Response(JSON.stringify({ address: "kancelaria", title }), { status: 201 });
    }
    return new Response(JSON.stringify([]), { status: 200 });
  });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("SiteList", () => {
  it("podaje agentowi katalog presetu i szablonu z odpowiedzi serwera", async () => {
    vi.stubGlobal("fetch", serwer());
    const onOpen = vi.fn();
    render(<SiteList onOpen={onOpen} />);

    fireEvent.click(await screen.findByText("Kancelaria prawna"));
    await waitFor(() => expect(onOpen).toHaveBeenCalledTimes(1));
    fireEvent.click(await screen.findByText("Kancelaria Astro"));
    await waitFor(() => expect(onOpen).toHaveBeenCalledTimes(2));

    const [[, zPresetu], [, zSzablonu]] = onOpen.mock.calls as [string, string][];
    expect(zPresetu).toContain(`(${PRESET})`);
    expect(zSzablonu).toContain(`(${SZABLON})`);
    expect(zPresetu + zSzablonu).not.toContain("/danaco/programy/web/");
  });
});
