// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/prerender-logo.test.tsx
// Responsibility:   Implements prerender-logo.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Logotyp strony z prerenderu: ta sama struktura co `Logotype`, wariant ciemny w pierwszym
// renderze hydratacji, a potem wariant zależny od motywu.

import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Logotype } from "../components/icons";
import { DostawcaDanych } from "../prerender/context";
import { LOGOTYP_CIEMNY, LogotypStrony } from "../prerender/logo";

afterEach(async () => {
  // Najpierw odmontowanie korzeni z `render`, potem sprzątanie dokumentu: zamontowany korzeń
  // reagowałby na zmianę klasy zadaniem schedulera już po zamknięciu środowiska jsdom pliku.
  cleanup();
  document.documentElement.classList.remove("dark");
  document.body.innerHTML = "";
  await new Promise((gotowe) => setTimeout(gotowe, 20));
});

describe("LogotypStrony", () => {
  it("w zwykłym renderze przeglądarki jest zwykłym Logotype (wariant zależny od motywu)", () => {
    document.documentElement.classList.add("dark");
    const { container } = render(<LogotypStrony height={22} className="max-sm:hidden" />);
    const wzor = render(<Logotype height={22} className="max-sm:hidden" />);
    expect(container.innerHTML).toBe(wzor.container.innerHTML);
    document.documentElement.classList.remove("dark");
    expect(render(<LogotypStrony />).container.querySelector("img")?.getAttribute("src")).toContain("jasny");
  });

  it("pierwszy render hydratacji ma ciemny znak jak HTML serwera, potem przejmuje motyw", async () => {
    // Serwer (bez motywu w dokumencie) i przeglądarka gościa z zapisanym motywem jasnym.
    const html = renderToString(<DostawcaDanych dane={null}><LogotypStrony height={24} /></DostawcaDanych>);
    const kontener = document.createElement("div");
    kontener.innerHTML = html;
    document.body.append(kontener);
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    const obraz = kontener.querySelector("img");
    expect(obraz?.getAttribute("src")).toBe(LOGOTYP_CIEMNY);
    let korzen: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      korzen = hydrateRoot(kontener, <DostawcaDanych dane={null}><LogotypStrony height={24} /></DostawcaDanych>);
    });
    // Motyw jasny (brak klasy „dark”): po hydratacji znak jasny.
    expect(kontener.querySelector("img")?.getAttribute("src")).toContain("jasny");
    await act(async () => {
      korzen?.unmount();
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
