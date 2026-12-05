// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/not-found-app.test.tsx
// Responsibility:   Implements not-found-app.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Adres spoza tras aplikacji pokazuje ekran „Nie znaleziono strony”: także po zalogowaniu.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const me = vi.hoisted(() => vi.fn());
vi.mock("../api", async (oryginal) => {
  const rzeczywisty = await oryginal<typeof import("../api")>();
  return { ...rzeczywisty, api: { ...rzeczywisty.api, me } };
});
vi.mock("../shell/workspace", () => ({ Workspace: () => <div data-testid="okno-robocze" /> }));
vi.mock("../components/login", () => ({ Login: () => <div data-testid="logowanie" /> }));
vi.mock("../landing/landing", () => ({ Landing: () => <div data-testid="strona-produktu" /> }));
vi.mock("../portal/portal", () => ({ Portal: () => <div data-testid="portal" /> }));

import App from "../app";

const robots = () => document.head.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "";

beforeEach(() => {
  me.mockReset();
});

afterEach(() => {
  cleanup();
  document.head.querySelectorAll("[data-portal-seo]").forEach((element) => element.remove());
  window.history.replaceState(null, "", "/");
});

describe("ekran „Nie znaleziono strony” w aplikacji", () => {
  it("zalogowany z literówką w adresie widzi ekran, nie czat", async () => {
    me.mockResolvedValue({ username: "audyt", cloud_url: "", gosc: false });
    window.history.replaceState(null, "", "/c/zly-adres");
    render(<App />);
    expect(await screen.findByRole("heading", { level: 1 })).toBeTruthy();
    expect(screen.queryByTestId("okno-robocze")).toBeNull();
    expect(screen.queryByTestId("logowanie")).toBeNull();
    expect(screen.getByText("/c/zly-adres")).toBeTruthy();
    expect(me).not.toHaveBeenCalled();
  });

  it("niezalogowany widzi ten sam ekran, nie logowanie", async () => {
    me.mockRejectedValue(new Error("brak sesji"));
    window.history.replaceState(null, "", "/cokolwiek");
    render(<App />);
    expect(await screen.findByRole("link", { name: "Kontakt" })).toBeTruthy();
    expect(screen.queryByTestId("logowanie")).toBeNull();
    expect(screen.queryByTestId("okno-robocze")).toBeNull();
  });

  it("moduł spoza listy tras też pokazuje ekran", async () => {
    window.history.replaceState(null, "", "/m/nieistnieje/x");
    render(<App />);
    expect(await screen.findByRole("link", { name: "Portal" })).toBeTruthy();
  });

  it("wyłącza indeksowanie na czas wyświetlania i zdejmuje je przy wyjściu", async () => {
    window.history.replaceState(null, "", "/zly-adres");
    render(<App />);
    await waitFor(() => expect(robots()).toMatch(/noindex/));
    fireEvent.click(screen.getByRole("link", { name: "Portal" }));
    expect(await screen.findByTestId("portal")).toBeTruthy();
    await waitFor(() => expect(robots()).not.toMatch(/noindex/));
  });

  it("odnośnik „Strona produktu” przechodzi na stronę produktu bez przeładowania", async () => {
    window.history.replaceState(null, "", "/zly-adres");
    render(<App />);
    fireEvent.click(await screen.findByRole("link", { name: "Strona produktu" }));
    expect(await screen.findByTestId("strona-produktu")).toBeTruthy();
    expect(window.location.pathname).toBe("/");
  });

  it("znane trasy nie trafiają na ekran", async () => {
    me.mockResolvedValue({ username: "audyt", cloud_url: "", gosc: false });
    window.history.replaceState(null, "", "/czat");
    render(<App />);
    expect(await screen.findByTestId("okno-robocze")).toBeTruthy();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
