// Animacja w karcie kroku to kod pakietu ruchu, nie nagranie planszy.
//
// Do 27 września 2026 karta narzędzia odtwarzała `motion/stany/wideo/<id>.mp4` — plansze
// specyfikacji z tytułem, podpisami i miniaturą okna, przycięte do paska. Testy pilnują,
// że karta nie wraca do nagrań i że stany i przejścia widoków nie trafiają do karty. Zgodność
// kopii kodu referencyjnego (`src/ruch/stany`) z pakietem sprawdza backend/tests/test_ruch_kopia.py
// — Vite nie wpuszcza testów do plików spoza katalogu frontendu.

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

vi.mock("../api", () => ({
  apiRequest: vi.fn(async (_metoda: string, _adres: string, cialo?: unknown) => cialo ?? {}),
}));
import { NagranieKroku } from "../components/NagranieKroku";
import { animacjaNarzedzia } from "../modules/mozliwosci/ruch";

describe("animacja karty kroku", () => {
  afterEach(cleanup);

  it("dla generowania obrazu gra animację „ilustracja”, a nie nagranie", () => {
    const { container } = render(<NagranieKroku narzedzie="generate_image" />);
    expect(container.querySelector("video")).toBeNull();
    expect(container.querySelector("[data-animacja-narzedzia]")?.getAttribute("data-animacja-narzedzia")).toBe(
      "ilustracja",
    );
  });

  it("stan albo przejście widoku nie trafia do karty kroku", () => {
    // server_programs → „widoki”, site_publish → „sukces”: to plansze z makietą okna.
    expect(animacjaNarzedzia("server_programs")).toBeNull();
    expect(animacjaNarzedzia("site_publish")).toBeNull();
    const { container } = render(<NagranieKroku narzedzie="server_programs" />);
    expect(container.innerHTML).toBe("");
  });

  it("narzędzia z rodziny pracy agenta dostają swoje animacje", () => {
    expect(animacjaNarzedzia("ocr_documents")).toBe("ocr");
    expect(animacjaNarzedzia("remove_background")).toBe("tlo");
    expect(animacjaNarzedzia("transcribe_audio")).toBe("transkrypcja");
    expect(animacjaNarzedzia("run_program")).toBe("automatyzacja");
  });
});
