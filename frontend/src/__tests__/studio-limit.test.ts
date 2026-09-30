// Studio: odmowa z powodu limitu zadań nie zostawia pustej „Nowej rozmowy” (audyt 7.15, karta 4.16).

import { beforeEach, describe, expect, it, vi } from "vitest";

const utworz = vi.fn();
const wyslij = vi.fn();
const usun = vi.fn();
vi.mock("../api", () => ({
  api: {
    createConversation: (...args: unknown[]) => utworz(...args),
    sendMessage: (...args: unknown[]) => wyslij(...args),
    deleteConversation: (...args: unknown[]) => usun(...args),
  },
}));
import { wyslijWNowejRozmowie } from "../modules/_tworczy/nowaRozmowa";

beforeEach(() => {
  utworz.mockReset().mockResolvedValue({ id: "r-1" });
  wyslij.mockReset();
  usun.mockReset().mockResolvedValue({ ok: true });
});

describe("nowa rozmowa w Studiu", () => {
  it("zwraca identyfikator, gdy wysyłka się uda", async () => {
    wyslij.mockResolvedValue({ run_id: "z-1" });

    await expect(wyslijWNowejRozmowie("Zrób napisy", ["p1"])).resolves.toBe("r-1");

    expect(wyslij).toHaveBeenCalledWith("r-1", "Zrób napisy", ["p1"]);
    expect(usun).not.toHaveBeenCalled();
  });

  it("po odmowie limitu usuwa świeżo założoną rozmowę i oddaje błąd", async () => {
    const odmowa = Object.assign(new Error("Plan Osobisty pozwala na 4 zadania naraz, a w toku jest już 4."), {
      status: 409,
    });
    wyslij.mockRejectedValue(odmowa);

    await expect(wyslijWNowejRozmowie("Zrób napisy", ["p1"])).rejects.toBe(odmowa);

    expect(usun).toHaveBeenCalledWith("r-1");
  });

  it("nieudane sprzątanie nie zasłania pierwotnego błędu", async () => {
    const odmowa = Object.assign(new Error("limit"), { status: 409 });
    wyslij.mockRejectedValue(odmowa);
    usun.mockRejectedValue(new Error("sieć"));

    await expect(wyslijWNowejRozmowie("x", [])).rejects.toBe(odmowa);
  });

  it.each([0, 502])("przy braku sieci i błędzie serwera (%i) rozmowa zostaje – mogła już przyjąć pliki", async (kod) => {
    const blad = Object.assign(new Error("Brak połączenia z serwerem."), { status: kod });
    wyslij.mockRejectedValue(blad);

    await expect(wyslijWNowejRozmowie("Zrób napisy", ["p1"])).rejects.toBe(blad);

    expect(usun).not.toHaveBeenCalled();
  });
});
