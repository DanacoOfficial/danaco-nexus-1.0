// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/terminal/__tests__/loading-error.test.tsx
// Responsibility:   Implements loading-error.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Gdy kawałek z xterm.js nie da się pobrać (brak sieci, nowe wydanie), panel mówi o tym po polsku
// i nie otwiera połączenia.

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TerminalPowloki } from "../terminal-shell";
import { dialogWJsdom } from "./dialog-jsdom";
import { FalszywyWebSocket } from "./falszywy-web-socket";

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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
