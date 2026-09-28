import { afterEach, describe, expect, it, vi } from "vitest";

import { ADRES_PUBLICZNY, adresBezwzgledny, podstawaAdresow } from "./adresPubliczny";

function naHoscie(hostname: string, origin: string): void {
  vi.stubGlobal("window", { location: { hostname, origin } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("adres kanoniczny na hostach domeny produktu", () => {
  it("host aplikacji wskazuje domenę główną, a nie siebie", () => {
    naHoscie("app.danaco-nexus.pl", "https://app.danaco-nexus.pl");
    expect(adresBezwzgledny("/portal/blog/plany-nexusa")).toBe(`${ADRES_PUBLICZNY}/portal/blog/plany-nexusa`);
  });

  it("przedsionek i domena główna też wskazują domenę główną", () => {
    for (const host of ["test-app.danaco-nexus.pl", "test.danaco-nexus.pl", "danaco-nexus.pl"]) {
      naHoscie(host, `https://${host}`);
      expect(podstawaAdresow()).toBe(ADRES_PUBLICZNY);
    }
  });

  it("poza domeną produktu zostaje adres bieżący", () => {
    naHoscie("localhost", "http://localhost:5173");
    expect(adresBezwzgledny("/")).toBe("http://localhost:5173/");
    naHoscie("danaco-nexus.pl.example.com", "https://danaco-nexus.pl.example.com");
    expect(podstawaAdresow()).toBe("https://danaco-nexus.pl.example.com");
  });
});
