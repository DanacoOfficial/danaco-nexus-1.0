// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/login-app.test.tsx
// Responsibility:   Implements login-app.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Ekran /zaloguj w oknie aplikacji: gość widzi logowanie kontem Nexus Home, zalogowany wraca
// pod adres z ?next= (albo do czatu), a dawne strony kont portalu przechodzą do Nexus Home.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";

const me = vi.hoisted(() => vi.fn());
vi.mock("../api", async (oryginal) => {
  const rzeczywisty = await oryginal<typeof import("../api")>();
  return { ...rzeczywisty, api: { ...rzeczywisty.api, me } };
});
vi.mock("../shell/workspace", () => ({ Workspace: () => <div data-testid="okno-robocze" /> }));
vi.mock("../landing/landing", () => ({ Landing: () => <div data-testid="strona-produktu" /> }));
vi.mock("../portal/portal", () => ({ Portal: () => <div data-testid="portal" /> }));

import App from "../app";
import { ApiError } from "../api";

const PIERWOTNE = Object.getOwnPropertyDescriptor(window, "location");

beforeEach(() => {
  me.mockReset();
});

afterEach(() => {
  cleanup();
  if (PIERWOTNE) Object.defineProperty(window, "location", PIERWOTNE);
  window.history.replaceState(null, "", "/");
});

describe("ekran /zaloguj w aplikacji", () => {
  it("gość widzi przejście do logowania w Home z zachowanym powrotem", async () => {
    me.mockRejectedValue(new ApiError(401, "Wymagane logowanie."));
    window.history.replaceState(null, "", "/zaloguj?next=%2Fm%2Fpliki");
    render(<App />);
    const zaloguj = await screen.findByRole("link", { name: "Zaloguj się" });
    expect(zaloguj.getAttribute("href")).toBe("/api/auth/home/login?next=%2Fm%2Fpliki");
    expect(screen.queryByTestId("okno-robocze")).toBeNull();
  });

  it("zalogowany wraca pod adres z ?next=", async () => {
    me.mockResolvedValue({ username: "Ala", cloud_url: "", gosc: "" });
    window.history.replaceState(null, "", "/zaloguj?next=%2Fm%2Fpliki");
    render(<App />);
    await waitFor(() => expect(window.location.pathname).toBe("/m/pliki"));
    expect(await screen.findByTestId("okno-robocze")).toBeTruthy();
  });

  it("zalogowany bez ?next= (albo z obcym adresem) trafia do czatu", async () => {
    me.mockResolvedValue({ username: "Ala", cloud_url: "", gosc: "" });
    window.history.replaceState(null, "", "/zaloguj?next=https%3A%2F%2Fobca.example");
    render(<App />);
    await waitFor(() => expect(window.location.pathname).toBe("/czat"));
  });

  it("zerwane łącze przy pytaniu o sesję nie wylogowuje: okno pyta ponownie", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      me.mockRejectedValueOnce(new TypeError("Failed to fetch"));
      me.mockResolvedValue({ username: "Ala", cloud_url: "", gosc: "" });
      window.history.replaceState(null, "", "/czat");
      render(<App />);
      await waitFor(() => expect(me).toHaveBeenCalledTimes(1));
      expect(screen.queryByRole("link", { name: "Zaloguj się" })).toBeNull();
      await vi.advanceTimersByTimeAsync(2_500);
      expect(await screen.findByTestId("okno-robocze")).toBeTruthy();
      expect(me).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("dawna strona konta portalu przechodzi do panelu konta Nexus Home", () => {
    const przejscie = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, pathname: "/portal/konto", search: "?widok=rejestracja", replace: przejscie },
    });
    render(<App />);
    expect(przejscie).toHaveBeenCalledWith("/api/auth/home/create-account");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
