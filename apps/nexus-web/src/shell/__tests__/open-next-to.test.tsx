// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/__tests__/open-next-to.test.tsx
// Responsibility:   Implements open-next-to.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// „Otwórz obok”: menu i Ctrl/⌘+kliknięcie na liście rozmów, przycisk w panelu zadań, Shift+Enter w palecie;
// pliki rozmowy w kolejności pojawienia się.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Sidebar } from "../../components/sidebar";
import { CommandPalette, type CommandItem } from "../../ui/command-palette";
import { TasksPanel } from "../tasks-panel";
import { plikiRozmowy } from "../use-conversation";

vi.mock("../../payments/api", async (oryginal) => {
  const rzeczywisty = await oryginal<typeof import("../../payments/api")>();
  return {
    ...rzeczywisty,
    platnosciApi: { ...rzeczywisty.platnosciApi, kredyty: vi.fn(async () => ({ stan: "w_porzadku", zuzycie: 0.4 })) },
  };
});

afterEach(cleanup);

const ROZMOWY = [{ id: "r1", title: "Raport", updated_at: new Date().toISOString(), active: false }];

function panelBoczny(rozszerzenia: Partial<Parameters<typeof Sidebar>[0]> = {}) {
  const onSelect = vi.fn();
  const onOtworzObok = vi.fn();
  render(
    <Sidebar
      conversations={ROZMOWY}
      currentId={null}
      username="Anna"
      cloudUrl=""
      open={false}
      theme="dark"
      onTheme={() => undefined}
      onSelect={onSelect}
      onOtworzObok={onOtworzObok}
      onNew={() => undefined}
      onRename={() => undefined}
      onDelete={() => undefined}
      onLogout={() => undefined}
      onZwin={() => undefined}
      zwiniety={false}
      onClose={() => undefined}
      {...rozszerzenia}
    />,
  );
  return { onSelect, onOtworzObok };
}

describe("lista rozmów", () => {
  it("zwykłe kliknięcie otwiera rozmowę tutaj, Ctrl i ⌘ – obok", () => {
    const { onSelect, onOtworzObok } = panelBoczny();
    const rozmowa = screen.getByRole("button", { name: "Raport" });
    fireEvent.click(rozmowa);
    expect(onSelect).toHaveBeenCalledWith("r1");
    expect(onOtworzObok).not.toHaveBeenCalled();
    fireEvent.click(rozmowa, { ctrlKey: true });
    fireEvent.click(rozmowa, { metaKey: true });
    expect(onOtworzObok).toHaveBeenCalledTimes(2);
    expect(onOtworzObok).toHaveBeenCalledWith("r1");
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("przycisk „Otwórz obok” przy rozmowie i pozycja w menu rozmowy", () => {
    const { onOtworzObok } = panelBoczny();
    const przyciski = screen.getAllByRole("button", { name: "Otwórz obok" });
    fireEvent.click(przyciski[0]!);
    expect(onOtworzObok).toHaveBeenCalledWith("r1");
    fireEvent.click(screen.getByRole("button", { name: "Działania rozmowy: Raport" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Otwórz obok" }));
    expect(onOtworzObok).toHaveBeenCalledTimes(2);
  });

  it("bez obsługi paneli nie ma pozycji „Otwórz obok”, ale Ctrl+kliknięcie otwiera zwyczajnie", () => {
    const { onSelect } = panelBoczny({ onOtworzObok: undefined });
    expect(screen.queryByRole("button", { name: "Otwórz obok" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Raport" }), { ctrlKey: true });
    expect(onSelect).toHaveBeenCalledWith("r1");
  });

  it("menu konta ma „Podziel okno” ze skrótem Ctrl+\\ i „Terminal”", () => {
    const podziel = vi.fn();
    const terminal = vi.fn();
    panelBoczny({ onPodzielOkno: podziel, onTerminal: terminal });
    fireEvent.click(screen.getByRole("button", { name: /Konto, plan i ustawienia/ }));
    const pozycja = screen.getByRole("menuitem", { name: /Podziel okno/ });
    expect(within(pozycja).getByText("\\")).toBeTruthy();
    fireEvent.click(pozycja);
    expect(podziel).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Konto, plan i ustawienia/ }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Terminal" }));
    expect(terminal).toHaveBeenCalled();
  });
});

describe("panel zadań", () => {
  const ZADANIE = {
    run_id: "run1",
    conversation_id: "r1",
    title: "Raport kwartalny",
    status: "running",
    mode: "chat",
    tool: null,
    created_at: new Date().toISOString(),
    started_at: new Date().toISOString(),
  };

  function panelZadan() {
    const onOpen = vi.fn();
    const onOtworzObok = vi.fn();
    const onClose = vi.fn();
    render(
      <TasksPanel tasks={[ZADANIE as never]} currentConversation={null} onOpen={onOpen} onOtworzObok={onOtworzObok} onClose={onClose} onChanged={() => undefined} />,
    );
    return { onOpen, onOtworzObok, onClose };
  }

  it("przycisk i Ctrl+kliknięcie otwierają rozmowę zadania obok, zwykłe kliknięcie – tutaj", () => {
    const { onOpen, onOtworzObok, onClose } = panelZadan();
    fireEvent.click(screen.getByRole("button", { name: /Otwórz obok/ }));
    expect(onOtworzObok).toHaveBeenCalledWith("r1");
    fireEvent.click(screen.getByText("Raport kwartalny"), { ctrlKey: true });
    expect(onOtworzObok).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByText("Raport kwartalny"));
    expect(onOpen).toHaveBeenCalledWith("r1");
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("wyróżnia zadania z rozmów widocznych w panelach", () => {
    render(
      <TasksPanel tasks={[ZADANIE as never]} currentConversation={null} otwarte={["r1"]} onOpen={() => undefined} onClose={() => undefined} onChanged={() => undefined} />,
    );
    expect(screen.getByText("Raport kwartalny").closest("li")!.className).toContain("border-accent");
  });
});

describe("paleta poleceń", () => {
  const dialogi = typeof HTMLDialogElement.prototype.close !== "function";

  function paleta(pozycje: CommandItem[]) {
    if (dialogi) {
      HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
        this.removeAttribute("open");
      };
    }
    render(
      <CommandPalette
        open
        onOpenChange={() => undefined}
        mode="all"
        onModeChange={() => undefined}
        query=""
        onQueryChange={() => undefined}
        items={pozycje}
        onAskAssistant={() => undefined}
      />,
    );
  }
  afterEach(() => {
    if (dialogi) Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  });

  it("Shift+Enter i Ctrl+kliknięcie uruchamiają pozycję z opcją „obok”, zwykły Enter – bez niej", () => {
    const naUruchom = vi.fn();
    paleta([{ id: "r1", group: "conversations", label: "Raport", obok: true, onRun: naUruchom }]);
    const pole = screen.getByRole("combobox");
    fireEvent.keyDown(pole, { key: "Enter" });
    expect(naUruchom).toHaveBeenLastCalledWith({});
    fireEvent.keyDown(pole, { key: "Enter", shiftKey: true });
    expect(naUruchom).toHaveBeenLastCalledWith({ obok: true });
    fireEvent.click(screen.getByRole("option", { name: /Raport/ }), { ctrlKey: true });
    expect(naUruchom).toHaveBeenLastCalledWith({ obok: true });
  });

  it("pozycja bez opcji „obok” ignoruje Shift, a podpowiedź skrótu pojawia się tylko przy pozycjach z „obok”", () => {
    const naUruchom = vi.fn();
    paleta([{ id: "m", group: "commands", label: "Moduł", onRun: naUruchom }]);
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter", shiftKey: true });
    expect(naUruchom).toHaveBeenLastCalledWith({});
    expect(screen.queryByText("otwórz obok")).toBeNull();
    cleanup();
    paleta([{ id: "r1", group: "conversations", label: "Raport", obok: true, onRun: () => undefined }]);
    expect(screen.getByText("otwórz obok")).toBeTruthy();
  });
});

describe("plikiRozmowy", () => {
  const plik = (id: string) => ({ id, name: `${id}.txt`, mime: "text/plain", size: 1 });

  it("zbiera załączniki, pliki kroków i dopisków w kolejności pojawienia się, bez powtórzeń", () => {
    const wynik = plikiRozmowy([
      { type: "user", id: 1, text: "", files: [plik("a")], created_at: "" },
      {
        type: "assistant",
        run_id: "r",
        status: "done",
        error: "",
        created_at: "",
        items: [
          { kind: "text", text: "x" },
          { kind: "tool", tool_use_id: "t", name: "n", status: "ok", summary: "", files: [plik("b"), plik("a")] },
          { kind: "dopisek", id: 1, text: "", files: [plik("c")], stan: "odebrana" },
          { kind: "notice", text: "n" },
        ],
      },
      { type: "user", id: 2, text: "", files: [plik("d"), plik("b")], created_at: "" },
    ]);
    expect(wynik.map((p) => p.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("pusta rozmowa nie ma plików", () => {
    expect(plikiRozmowy([])).toEqual([]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
