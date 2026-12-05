// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/prerender/logo.tsx
// Responsibility:   Implements logo.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Logotyp poziomy w stronie z prerenderu.
//
// `Logotype` z `components/icons.tsx` dobiera wariant do motywu, czytając klasę korzenia
// dokumentu już w pierwszym renderze. Serwer motywu nie zna (strona gościa jest ciemna),
// więc gość z zapisanym motywem jasnym dostałby w hydratacji inny `src` niż w HTML-u,
// a React atrybutów nie poprawia. Pierwszy render hydratacji rysuje więc wariant ciemny,
// a zwykły `Logotype` (zależny od motywu) przejmuje zaraz po niej.

import { Logotype } from "../components/icons";
import { useRenderZPrerenderu } from "./context";

export const LOGOTYP_CIEMNY = "/znak/logo-poziome-ciemny.svg";

export function LogotypStrony({ height = 24, className = "" }: { height?: number; className?: string }) {
  const zPrerenderu = useRenderZPrerenderu();
  if (!zPrerenderu) return <Logotype height={height} className={className} />;
  // Ta sama struktura co `Logotype`: sprawdza to test `prerender-logotyp`.
  return (
    <span className={`inline-flex ${className}`} style={{ height }}>
      <img src={LOGOTYP_CIEMNY} style={{ height }} alt="Danaco Nexus" draggable={false} />
    </span>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
