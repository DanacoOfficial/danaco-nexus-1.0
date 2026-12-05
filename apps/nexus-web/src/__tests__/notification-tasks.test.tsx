// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/notification-tasks.test.tsx
// Responsibility:   Implements notification-tasks.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Dymek o zadaniu z tła mówi to, co się naprawdę stało: zakończone, nie powiodło się albo anulowane.

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { opisZakonczenia, powiadomienieOZadaniu } from "../shell/tasks-panel";
import { Toasts } from "../shell/toasts";
import type { ActiveTask } from "../shell/start-api";

afterEach(cleanup);

const zadanie: ActiveTask = {
  run_id: "r1",
  conversation_id: "c1",
  title: "Raport miesięczny",
  mode: "agent",
  status: "running",
  created_at: "2026-09-29T10:00:00Z",
  started_at: null,
  tool: "",
};

describe("powiadomienie o zadaniu", () => {
  it("nazywa stan według statusu zadania", () => {
    expect(opisZakonczenia("done").title).toBe("Zakończone");
    expect(opisZakonczenia("failed").title).toBe("Nie powiodło się");
    expect(opisZakonczenia("cancelled").title).toBe("Anulowane");
  });

  it("nieznany stan nie udaje sukcesu", () => {
    const opis = opisZakonczenia(null);
    expect(opis.title).not.toBe("Zakończone");
    expect(opis.wariant).toBe("neutralny");
  });

  it("dymek anulowanego zadania mówi „Anulowane” i nie pokazuje ujęcia sukcesu", () => {
    const dymek = powiadomienieOZadaniu(zadanie, "cancelled", () => undefined);
    const { container } = render(<Toasts toasts={[dymek]} onDismiss={() => undefined} />);
    expect(screen.getByText("Anulowane")).toBeTruthy();
    expect(screen.getByText("Raport miesięczny")).toBeTruthy();
    expect(container.querySelector("video, img")).toBeNull();
  });

  it("przycisk dymku otwiera rozmowę zadania", () => {
    let otwarta = "";
    const dymek = powiadomienieOZadaniu(zadanie, "done", (id) => (otwarta = id));
    dymek.onAction?.();
    expect(otwarta).toBe("c1");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
