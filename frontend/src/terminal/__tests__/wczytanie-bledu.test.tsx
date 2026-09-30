// Gdy kawałek z xterm.js nie da się pobrać (brak sieci, nowe wydanie), panel mówi o tym po polsku
// i nie otwiera połączenia.

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TerminalPowloki } from "../TerminalPowloki";
import { dialogWJsdom } from "./dialogJsdom";
import { FalszywyWebSocket } from "./falszywyWebSocket";

dialogWJsdom();

vi.mock("@xterm/xterm", () => {
  throw new Error("Nie udało się pobrać kawałka");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("terminal bez kawałka xterm", () => {
  it("pokazuje komunikat o błędzie wczytania i nie łączy się z serwerem", async () => {
    FalszywyWebSocket.wyczysc();
    vi.stubGlobal("WebSocket", FalszywyWebSocket);
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, json: async () => null })));
    localStorage.setItem("nexus-terminal-samouczek", "1");
    render(<TerminalPowloki projekt="demo" />);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Nie udało się wczytać terminala"));
    expect(FalszywyWebSocket.instancje).toHaveLength(0);
  });
});
