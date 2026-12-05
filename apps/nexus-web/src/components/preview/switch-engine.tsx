// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/switch-engine.tsx
// Responsibility:   Implements switch-engine.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Przełącznik silnika edytora kodu (rozbudowany Monaco / lekki CodeMirror): edytor pliku i Ustawienia.

import { Select } from "../../ui";
import { OPCJE_SILNIKA, type SilnikKodu } from "./engine-code";

export function PrzelacznikSilnika({
  silnik,
  naZmiane,
  className,
  bezOpisow = false,
}: {
  silnik: SilnikKodu;
  naZmiane: (silnik: SilnikKodu) => void;
  className?: string;
  /** W ciasnym pasku narzędzi lista bez objaśnień pod nazwami. */
  bezOpisow?: boolean;
}) {
  return (
    <Select<SilnikKodu>
      label="Silnik edytora kodu"
      hideLabel
      size="sm"
      className={className ?? "w-40"}
      value={silnik}
      onChange={naZmiane}
      options={bezOpisow ? OPCJE_SILNIKA.map(({ value, label }) => ({ value, label })) : OPCJE_SILNIKA}
    />
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
