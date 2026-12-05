// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/inflection.test.ts
// Responsibility:   Implements inflection.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from "vitest";

import { liczbaNarzedzi, odmiana } from "../data/inflection";

describe("odmiana liczebnika", () => {
  it("dobiera formę jak w polszczyźnie", () => {
    expect([1, 2, 4, 5, 12, 14, 22, 82, 85, 112].map((n) => odmiana(n, "a", "b", "c"))).toEqual([
      "a", "b", "b", "c", "c", "c", "b", "b", "c", "c",
    ]);
    expect(liczbaNarzedzi(82)).toBe("82 narzędzia");
    expect(liczbaNarzedzi(81)).toBe("81 narzędzi");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
