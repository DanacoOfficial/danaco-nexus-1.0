// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/motion-states.test.tsx
// Responsibility:   Implements motion-states.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Animacja w karcie kroku to kod pakietu ruchu, nie nagranie planszy.
//
// Do 27 września 2026 karta narzędzia odtwarzała `motion/states/wideo/<id>.mp4` — plansze
// specyfikacji z tytułem, podpisami i miniaturą okna, przycięte do paska. Testy pilnują,
// że karta nie wraca do nagrań i że stany i przejścia widoków nie trafiają do karty. Zgodność
// kopii kodu referencyjnego (`src/motion/states`) z pakietem sprawdza backend/tests/test_motion_backup.py
// — Vite nie wpuszcza testów do plików spoza katalogu frontendu.

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

vi.mock("../api", () => ({
  apiRequest: vi.fn(async (_metoda: string, _adres: string, cialo?: unknown) => cialo ?? {}),
}));
import { NagranieKroku } from "../components/recording-step";
import { animacjaKroku, animacjaNarzedzia } from "../modules/capabilities/motion";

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
    expect(animacjaKroku("run_program", "/opt/test-programs/bin/rembg")).toBe("tlo");
    expect(animacjaKroku("run_program", "whisperx")).toBe("transkrypcja");
    expect(animacjaKroku("run_program", "realesrgan")).toBe("powiekszanie");
    expect(animacjaKroku("run_program", "/opt/test-programs/audio/lektor/chatterbox/srodowisko/bin/python")).toBe(
      "transkrypcja",
    );
    expect(animacjaKroku("run_program", "/opt/test-programs/images/twarze/srodowisko/bin/python")).toBe("odnawianie");
    expect(animacjaKroku("run_program", "python (dzwiek)")).toBe("transkrypcja");
    expect(animacjaKroku("run_program", "/opt/test-programs/images/rembg/srodowisko/bin/python")).toBe("tlo");
    // Program bez własnej animacji zostaje przy ogólnej animacji uruchamiania.
    expect(animacjaKroku("run_program", "jq")).toBe("automatyzacja");
    expect(animacjaNarzedzia("search_documents")).toBe("wiedza");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
