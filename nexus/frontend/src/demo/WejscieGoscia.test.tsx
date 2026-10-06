import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WejscieGoscia } from "./WejscieGoscia";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type Zapytanie = [string, RequestInit | undefined];

function serwer(odpowiedzGoscia: () => Response) {
  return vi.fn(async (url: string, _init?: RequestInit) => {
    if (url === "/api/auth/gosc") return odpowiedzGoscia();
    return new Response("{}", { status: 200 });
  });
}

function zakladania(fetch: ReturnType<typeof serwer>): Zapytanie[] {
  return (fetch.mock.calls as Zapytanie[]).filter(([url]) => url === "/api/auth/gosc");
}

describe("WejscieGoscia", () => {
  it("samo wczytanie /wyprobuj nie zakłada konta próbnego — zakłada je dopiero „Zacznij”", async () => {
    const fetch = serwer(() => new Response(JSON.stringify({ username: "Gość", gosc: "1" }), { status: 200 }));
    vi.stubGlobal("fetch", fetch);
    render(<WejscieGoscia onWejscie={vi.fn()} />);

    expect(screen.getByRole("heading", { name: /bez rejestracji/ })).toBeTruthy();
    await new Promise((gotowe) => setTimeout(gotowe, 20));
    expect(zakladania(fetch)).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "Zacznij" }));
    await waitFor(() => expect(zakladania(fetch)).toHaveLength(1));
    expect(zakladania(fetch)[0][1]?.method).toBe("POST");
  });

  it("odmowa serwera zostawia komunikat i pozwala spróbować ponownie", async () => {
    const komunikat = "Z tego łącza założono już kilka kont próbnych. Załóż zwykłe konto albo spróbuj jutro.";
    const fetch = serwer(() => new Response(JSON.stringify({ detail: komunikat }), { status: 429 }));
    vi.stubGlobal("fetch", fetch);
    render(<WejscieGoscia onWejscie={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Zacznij" }));

    expect((await screen.findByRole("alert")).textContent).toBe(komunikat);
    fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
    await waitFor(() => expect(zakladania(fetch)).toHaveLength(2));
  });
});
