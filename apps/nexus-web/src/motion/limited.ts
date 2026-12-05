// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/motion/limited.ts
// Responsibility:   Implements limited.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Ograniczony ruch odczytywany w renderze bez rozjazdu z HTML-em z prerenderu.

import { ograniczonyRuch } from "../preferences";
import { useRenderZPrerenderu } from "../prerender/context";

/**
 * Czy ruch ma być ograniczony – do użycia w renderze. Na serwerze i w pierwszym renderze
 * hydratacji zwraca `false` (tak rysuje się strona z prerenderu), potem – jak `ograniczonyRuch()`.
 * W zwykłym renderze przeglądarki od razu wartość rzeczywista.
 */
export function useOgraniczonyRuch(): boolean {
  const zPrerenderu = useRenderZPrerenderu();
  return zPrerenderu ? false : ograniczonyRuch();
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
