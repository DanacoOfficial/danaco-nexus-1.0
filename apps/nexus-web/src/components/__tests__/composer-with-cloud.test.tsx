// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/__tests__/composer-with-cloud.test.tsx
// Responsibility:   Implements composer-with-cloud.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../api";
import { zPrzeciaganiaChmury } from "../../shell/files-to-conversations";
import { Composer } from "../composer";

const doRozmowy = vi.hoisted(() => vi.fn());

vi.mock("../../modules/cloud/api", async (oryginal) => ({
  ...(await oryginal<typeof import("../../modules/cloud/api")>()),
  cloudApi: { importujPliki: doRozmowy },
}));
vi.mock("../../voice/use-dictation", () => ({
  dyktowanieDostepne: () => false,
  useDyktowanie: () => ({ stan: "bezczynny", blad: "", przelacz: vi.fn(), wyczyscBlad: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const plik = (id: string, name: string) => ({ id, name, mime: "text/plain", size: 12 });

function pokaz(conversationId: string | null, sciezki: string[], onSend = vi.fn().mockResolvedValue(true)) {
  const zuzyte = vi.fn();
  render(
    <Composer
      conversationId={conversationId}
      running={false}
      onSend={onSend}
      onStop={vi.fn()}
      droppedFiles={[]}
      onDroppedConsumed={vi.fn()}
      droppedCloud={sciezki}
      onDroppedCloudConsumed={zuzyte}
      prefill=""
      onPrefillConsumed={vi.fn()}
    />,
  );
  return { onSend, zuzyte };
}

describe("Composer – upuszczenie z Chmury", () => {
  it("nowa rozmowa: wywołuje import bez rozmowy i dodaje kartę pliku", async () => {
    doRozmowy.mockResolvedValue({ conversation_id: null, run_id: null, files: [plik("f1", "FV 1.txt")] });
    const { onSend, zuzyte } = pokaz(null, ["/Faktury/FV 1.txt"]);
    expect(await screen.findByText("FV 1.txt")).toBeTruthy();
    expect(doRozmowy).toHaveBeenCalledWith(["/Faktury/FV 1.txt"], null);
    expect(zuzyte).toHaveBeenCalled();
    // Pierwsza wiadomość niesie identyfikator pliku – serwer przypina go do nowej rozmowy.
    fireEvent.click(await screen.findByRole("button", { name: "Wyślij" }));
    await waitFor(() => expect(onSend).toHaveBeenCalledWith("", [expect.objectContaining({ id: "f1" })]));
  });

  it("istniejąca rozmowa: przekazuje jej identyfikator", async () => {
    doRozmowy.mockResolvedValue({ conversation_id: "c1", run_id: null, files: [plik("f2", "a.txt")] });
    pokaz("c1", ["/a.txt"]);
    expect(await screen.findByText("a.txt")).toBeTruthy();
    expect(doRozmowy).toHaveBeenCalledWith(["/a.txt"], "c1");
  });

  it("pomija foldery i dodaje pliki, z komunikatem", async () => {
    doRozmowy.mockImplementation(async (paths: string[]) => {
      if (paths[0] === "/Faktury") throw new ApiError(400, "Faktury jest folderem – wybierz pliki.");
      return { conversation_id: null, run_id: null, files: [plik("f3", "b.txt")] };
    });
    pokaz(null, ["/Faktury", "/b.txt"]);
    expect(await screen.findByText("b.txt")).toBeTruthy();
    expect(screen.queryByText("Faktury")).toBeNull();
    expect((await screen.findByRole("alert")).textContent).toMatch(/Foldery pominięto/);
  });

  it("same foldery: komunikat i brak kart", async () => {
    doRozmowy.mockRejectedValue(new ApiError(400, "Faktury jest folderem – wybierz pliki."));
    pokaz(null, ["/Faktury"]);
    expect((await screen.findByRole("alert")).textContent).toMatch(/Folderów nie da się dołączyć/);
    expect(screen.queryByLabelText("Usuń załącznik")).toBeNull();
  });

  it("inny błąd (np. limit przestrzeni) pokazuje komunikat serwera", async () => {
    doRozmowy.mockRejectedValue(new ApiError(413, "Brak miejsca w przestrzeni konta."));
    pokaz(null, ["/duzy.bin"]);
    expect((await screen.findByRole("alert")).textContent).toBe("Brak miejsca w przestrzeni konta.");
  });
});

describe("zPrzeciaganiaChmury", () => {
  const dane = (surowe: string) => ({ getData: (typ: string) => (typ === "application/x-nexus-chmura" ? surowe : "") }) as DataTransfer;
  it("czyta ścieżki z przeciągania z Chmury", () => {
    expect(zPrzeciaganiaChmury(dane(JSON.stringify({ paths: ["/a", "/b"] })))).toEqual(["/a", "/b"]);
  });
  it("zwraca null dla innych danych i uszkodzonego JSON", () => {
    expect(zPrzeciaganiaChmury(dane(""))).toBeNull();
    expect(zPrzeciaganiaChmury(dane("{"))).toBeNull();
    expect(zPrzeciaganiaChmury(dane(JSON.stringify({ paths: [] })))).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
