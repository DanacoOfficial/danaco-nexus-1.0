// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/__tests__/composer-version-work.test.tsx
// Responsibility:   Implements composer-version-work.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Composer } from "../composer";
import { wyczyscWersje } from "../versions-work";

vi.mock("../../voice/use-dictation", () => ({
  dyktowanieDostepne: () => false,
  useDyktowanie: () => ({ stan: "bezczynny", blad: "", przelacz: vi.fn(), wyczyscBlad: vi.fn() }),
}));

beforeEach(wyczyscWersje);
afterEach(cleanup);

function pole() {
  return screen.getByLabelText("Wiadomość do Nexusa") as HTMLTextAreaElement;
}

function Wersja({ id, panel = 0, onSend = vi.fn().mockResolvedValue(true) }: { id: string | null; panel?: number; onSend?: () => Promise<boolean> }) {
  return (
    <StrictMode>
      <Composer
        conversationId={id}
        panel={panel}
        running={false}
        onSend={onSend}
        onStop={vi.fn()}
        droppedFiles={[]}
        onDroppedConsumed={vi.fn()}
        prefill=""
        onPrefillConsumed={vi.fn()}
      />
    </StrictMode>
  );
}

const pisz = (tekst: string) => fireEvent.change(pole(), { target: { value: tekst } });

describe("Composer – wersja robocza według rozmowy", () => {
  it("przeżywa zmianę rozmowy w panelu i powrót", async () => {
    const { rerender } = render(<Wersja id="a" />);
    pisz("szkic A");
    rerender(<Wersja id="b" />);
    await waitFor(() => expect(pole().value).toBe(""));
    pisz("szkic B");
    rerender(<Wersja id="a" />);
    await waitFor(() => expect(pole().value).toBe("szkic A"));
    rerender(<Wersja id="b" />);
    await waitFor(() => expect(pole().value).toBe("szkic B"));
  });

  it("przeżywa ponowne zamontowanie (zamiana paneli), także panelu z nową rozmową", async () => {
    const pierwszy = render(<Wersja id="a" panel={0} />);
    pisz("szkic A");
    pierwszy.unmount();
    const nowa = render(<Wersja id={null} panel={0} />);
    pisz("szkic nowej");
    nowa.unmount();
    // Po zamianie paneli rozmowa „a” jest w panelu 1, a nowa rozmowa w panelu 0 zostaje bez zmian.
    render(<Wersja id="a" panel={1} />);
    await waitFor(() => expect(pole().value).toBe("szkic A"));
    cleanup();
    // Nowa rozmowa przeniesiona do panelu 1 też odzyskuje szkic.
    render(<Wersja id={null} panel={1} />);
    await waitFor(() => expect(pole().value).toBe("szkic nowej"));
  });

  it("dwa panele z nową rozmową nie kopiują sobie szkicu", async () => {
    const lewy = render(<Wersja id={null} panel={0} />);
    pisz("tylko lewy");
    const prawy = render(<Wersja id={null} panel={1} />);
    expect((within(prawy.container).getByLabelText("Wiadomość do Nexusa") as HTMLTextAreaElement).value).toBe("");
    lewy.unmount();
    prawy.unmount();
  });

  it("wysłanie czyści wersję roboczą", async () => {
    const onSend = vi.fn().mockResolvedValue(true);
    const { unmount } = render(<Wersja id="a" onSend={onSend} />);
    pisz("do wysłania");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Wyślij" }));
    });
    await waitFor(() => expect(pole().value).toBe(""));
    unmount();
    render(<Wersja id="a" />);
    expect(pole().value).toBe("");
  });

  it("nowa rozmowa zakładana z wysyłanej wiadomości nie zostawia szkicu w innej nowej rozmowie", async () => {
    let zakonczWysylke: (ok: boolean) => void = () => {};
    const onSend = vi.fn(() => new Promise<boolean>((zakoncz) => (zakonczWysylke = zakoncz)));
    const { rerender, unmount } = render(<Wersja id={null} onSend={onSend} />);
    pisz("pierwsza wiadomość");
    fireEvent.click(screen.getByRole("button", { name: "Wyślij" }));
    // Serwer zakłada rozmowę w trakcie wysyłania: identyfikator się zmienia, tekst zostaje w polu.
    rerender(<Wersja id="nowa-id" onSend={onSend} />);
    expect(pole().value).toBe("pierwsza wiadomość");
    await act(async () => zakonczWysylke(true));
    await waitFor(() => expect(pole().value).toBe(""));
    unmount();
    render(<Wersja id={null} />);
    expect(pole().value).toBe("");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
