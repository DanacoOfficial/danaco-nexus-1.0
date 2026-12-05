// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/uzyj.ts
// Responsibility:   Implements uzyj.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Pomocniczy zaczep strony produktu: tło sekcji z pakietu grafik.
// Widoczność w polu widzenia prowadzi jeden zaczep warstwy ruchu — `useWidocznosc` z `src/motion`.

import { type CSSProperties } from "react";
import { useRenderZPrerenderu } from "../prerender/context";
import { WEJSCIE_LOGOWANIA, wejscieDoAplikacji } from "../trace-login";

/** Tło sekcji z `landing/backgrounds/grafiki` — AVIF, a gdy go nie ma, WebP. */
export function tlo(nazwa: string, krycie = 0.55): CSSProperties {
  return {
    "--tlo": `image-set(url("/tla/${nazwa}.avif") type("image/avif"), url("/tla/${nazwa}.webp") type("image/webp"))`,
    "--tlo-krycie": krycie,
  } as CSSProperties;
}

/**
 * Tło sekcji w renderze. Pierwszy rysunek z prerenderu jest bez tła: obrazy tła są w HTML-u od razu,
 * więc przeglądarka pobierałaby je razem z arkuszem i skryptami, zanim pokaże pierwszy ekran.
 * Tło wchodzi zaraz po hydratacji.
 */
export function useTlo(nazwa: string, krycie = 0.55): CSSProperties | undefined {
  const zPrerenderu = useRenderZPrerenderu();
  return zPrerenderu ? undefined : tlo(nazwa, krycie);
}

/** Pasmo strony produktu: jedna szerokość i jeden margines boczny dla całej strony.
 *
 * Topbar, hero, każda sekcja i stopka mają zaczynać się w tej samej pionowej linii — własna
 * szerokość jednej sekcji to rozjazd widoczny od pierwszego spojrzenia. Margines rośnie ze
 * szerokością okna, żeby na laptopie treść nie kleiła się do krawędzi.
 */
export { PASMO } from "../ui/band";

/**
 * Wejście do aplikacji ze strony produktu. Ślad logowania leży w pamięci przeglądarki, więc
 * pierwszy render hydratacji (i serwer) pokazuje wejście gościa, a wersję „Otwórz aplikację”
 * dla zalogowanego React rysuje zaraz po hydratacji.
 */
export function useWejscieDoAplikacji(): { adres: string; etykieta: string } {
  const zPrerenderu = useRenderZPrerenderu();
  return zPrerenderu ? WEJSCIE_LOGOWANIA : wejscieDoAplikacji();
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
