// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/error-microphone.test.ts
// Responsibility:   Implements error-microphone.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi, afterEach } from "vitest";
import { bladMikrofonu } from "../voice/voice-mode";

function blad(nazwa: string): DOMException {
  return new DOMException("Requested device not found", nazwa);
}

describe("bladMikrofonu", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("tłumaczy brak zgody i podpowiada, co zrobić", () => {
    expect(bladMikrofonu(blad("NotAllowedError"))).toMatch(/Zezwól na mikrofon/);
  });

  it("tłumaczy brak urządzenia zamiast pokazywać komunikat przeglądarki", () => {
    const tekst = bladMikrofonu(blad("NotFoundError"));
    expect(tekst).toMatch(/Nie znaleziono mikrofonu/);
    expect(tekst).not.toMatch(/Requested device/);
  });

  it("tłumaczy zajęte urządzenie", () => {
    expect(bladMikrofonu(blad("NotReadableError"))).toMatch(/zajęty przez inny program/);
  });

  it("w kontekście bez HTTPS kieruje na bezpieczny adres", () => {
    vi.stubGlobal("isSecureContext", false);
    expect(bladMikrofonu(new Error("boom"))).toMatch(/HTTPS/);
  });

  it("nieznany błąd zamienia na komunikat produktowy", () => {
    vi.stubGlobal("isSecureContext", true);
    const tekst = bladMikrofonu("cokolwiek");
    expect(tekst).toMatch(/Nie udało się uruchomić mikrofonu/);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
