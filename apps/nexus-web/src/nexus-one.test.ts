// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/nexus-one.test.ts
// Responsibility:   Implements nexus-one.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from "vitest";

import { adresWNexusOne } from "./nexus-one";

describe("adresWNexusOne", () => {
  it("koduje adres http(s) w odnośniku nexus://", () => {
    expect(adresWNexusOne("https://example.com/a?b=1&c=2")).toBe(
      "nexus://nexus-newtab/?open=https%3A%2F%2Fexample.com%2Fa%3Fb%3D1%26c%3D2",
    );
    expect(adresWNexusOne("http://example.com")).toBe("nexus://nexus-newtab/?open=http%3A%2F%2Fexample.com%2F");
  });

  it("odrzuca adresy inne niż http(s) i względne", () => {
    for (const adres of ["chrome://settings", "javascript:alert(1)", "file:///etc/passwd", "mailto:a@b.pl", "/m/cloud", "#kotwica", ""]) {
      expect(adresWNexusOne(adres), adres).toBeNull();
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
