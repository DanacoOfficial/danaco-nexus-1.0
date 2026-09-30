// „Wróć na stronę” na ekranie wejścia gościa: w przeglądarce prowadzi na „/” (strona produktu),
// w oknie aplikacji na „/start” – tam „/” jest startem aplikacji.

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WejscieGoscia } from "../demo/WejscieGoscia";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("odnośnik do strony produktu na ekranie wejścia gościa", () => {
  it("w przeglądarce prowadzi na „/”", () => {
    render(<WejscieGoscia onWejscie={() => undefined} />);
    expect(screen.getByRole("link", { name: "Wróć na stronę" }).getAttribute("href")).toBe("/");
  });

  it("w oknie aplikacji na komputer i Androida prowadzi na „/start”", () => {
    for (const agent of ["Mozilla/5.0 Electron/31.0 Safari/537.36", "Mozilla/5.0 (Linux; Android 14) NexusAndroid/1.0"]) {
      vi.spyOn(navigator, "userAgent", "get").mockReturnValue(agent);
      render(<WejscieGoscia onWejscie={() => undefined} />);
      expect(screen.getByRole("link", { name: "Wróć na stronę" }).getAttribute("href")).toBe("/start");
      cleanup();
      vi.restoreAllMocks();
    }
  });
});
