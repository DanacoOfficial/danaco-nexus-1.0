// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/terminal/__tests__/dialog-jsdom.ts
// Responsibility:   Implements dialog-jsdom.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// jsdom nie ma `HTMLDialogElement.close()` ani `showModal()`, a ui/dialog zamyka się nimi.
import { afterAll, beforeAll } from "vitest";

export function dialogWJsdom(): void {
  const proto = HTMLDialogElement.prototype as unknown as Record<string, unknown>;
  const braki = ["close", "showModal"].filter((nazwa) => typeof proto[nazwa] !== "function");
  beforeAll(() => {
    if (braki.includes("close")) {
      proto.close = function (this: HTMLDialogElement) {
        this.removeAttribute("open");
      };
    }
    if (braki.includes("showModal")) {
      proto.showModal = function (this: HTMLDialogElement) {
        this.setAttribute("open", "");
      };
    }
  });
  afterAll(() => {
    for (const nazwa of braki) Reflect.deleteProperty(proto, nazwa);
  });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
