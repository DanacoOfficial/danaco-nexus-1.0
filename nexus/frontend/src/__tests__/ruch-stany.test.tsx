// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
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
import { animacjaKroku, animacjaNarzedzia } from "../modules/mozliwosci/ruch";

describe("animacja karty kroku", () => {
  afterEach(cleanup);

  it("dla generowania obrazu gra animację „ilustracja”, a nie nagranie", () => {
    // Obraz z opisu agent robi sam programem serwera — karta patrzy na uruchomiony program.
    const { container } = render(<NagranieKroku narzedzie="run_program" program="sd-cpp" />);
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

  it("run_program gra animację uruchomionego programu", () => {
    expect(animacjaKroku("run_program", "tesseract")).toBe("ocr");
    expect(animacjaKroku("run_program", "/danaco-nexus/danaco-programs/bin/rembg")).toBe("tlo");
    expect(animacjaKroku("run_program", "whisperx")).toBe("transkrypcja");
    expect(animacjaKroku("run_program", "realesrgan")).toBe("powiekszanie");
    expect(animacjaKroku("run_program", "/danaco-nexus/danaco-programs/audio/lektor/chatterbox/srodowisko/bin/python")).toBe(
      "transkrypcja",
    );
    expect(animacjaKroku("run_program", "/danaco-nexus/danaco-programs/images/twarze/srodowisko/bin/python")).toBe("odnawianie");
    expect(animacjaKroku("run_program", "python (dzwiek)")).toBe("transkrypcja");
    expect(animacjaKroku("run_program", "/danaco-nexus/danaco-programs/images/rembg/srodowisko/bin/python")).toBe("tlo");
    // Program bez własnej animacji zostaje przy ogólnej animacji uruchamiania.
    expect(animacjaKroku("run_program", "jq")).toBe("automatyzacja");
    expect(animacjaNarzedzia("search_documents")).toBe("wiedza");
  });
});
