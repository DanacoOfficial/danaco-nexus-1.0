// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/__tests__/sources.test.ts
// Responsibility:   Implements sources.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  adapterZrodla,
  dekodujTekst,
  KonfliktWersji,
  komunikatBledu,
  kodujTekst,
  mimeDlaNazwy,
  rozpoznajTyp,
  sha256Hex,
  ZajetyProjekt,
} from "../sources";
import { ApiError } from "../../../api";

afterEach(() => vi.unstubAllGlobals());

describe("rozpoznajTyp", () => {
  it.each([
    ["strona.html", "text/html", "html"],
    ["zdjecie.PNG", "image/png", "obraz"],
    ["zdjecie.jpeg", "image/jpeg", "obraz"],
    ["README.md", "text/markdown", "markdown"],
    ["notatki.txt", "text/plain", "tekst"],
    ["dane.json", "application/json", "json"],
    ["app.py", "text/x-python", "tekst"],
    ["umowa.pdf", "application/pdf", "pdf"],
  ])("rozpoznaje %s po rozszerzeniu", (nazwa, mime, rodzaj) => {
    expect(rozpoznajTyp(nazwa, mime).rodzaj).toBe(rodzaj);
    expect(rozpoznajTyp(nazwa, "").rodzaj).toBe(rodzaj);
  });

  it.each([
    ["bez-rozszerzenia", "text/html; charset=utf-8", "html"],
    ["plik", "image/webp", "obraz"],
    ["plik", "application/json", "json"],
    ["plik", "text/markdown", "markdown"],
    ["plik", "application/pdf", "pdf"],
    ["plik", "text/plain", "tekst"],
    ["plik", "audio/mpeg", "audio"],
    ["plik", "video/mp4", "wideo"],
    ["plik", "application/zip", "inny"],
    ["plik", "", "inny"],
  ])("rozpoznaje %s (%s) po MIME jako %s", (nazwa, mime, rodzaj) => {
    expect(rozpoznajTyp(nazwa, mime).rodzaj).toBe(rodzaj);
  });

  it("rozszerzenie ma pierwszeństwo przed błędnym MIME", () => {
    expect(rozpoznajTyp("a.json", "application/octet-stream").rodzaj).toBe("json");
  });

  it("nazwa zaczynająca się od kropki nie ma rozszerzenia", () => {
    expect(rozpoznajTyp(".env", "").rodzaj).toBe("inny");
  });

  it("podaje język podświetlania", () => {
    expect(rozpoznajTyp("a.py").jezyk).toBe("python");
    expect(rozpoznajTyp("a.ts").jezyk).toBe("typescript");
    expect(rozpoznajTyp("a.yml").jezyk).toBe("yaml");
    expect(rozpoznajTyp("a.sql").jezyk).toBe("sql");
    expect(rozpoznajTyp("a.txt").jezyk).toBe("tekst");
  });

  it("mimeDlaNazwy zastępuje ogólny typ binarny typem z rozszerzenia", () => {
    expect(mimeDlaNazwy("a.png", "application/octet-stream")).toBe("image/png");
    expect(mimeDlaNazwy("a.png", "image/jpeg")).toBe("image/jpeg");
  });
});

function atrapaFetch(odpowiedz: (url: string) => Response) {
  const wywolania: { url: string; init: RequestInit }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      wywolania.push({ url, init });
      return odpowiedz(url);
    }),
  );
  return wywolania;
}

describe("adapterZrodla – adresy", () => {
  it("pliki rozmów", () => {
    const a = adapterZrodla({ rodzaj: "plikiRozmow", kontekst: "abc-1" });
    expect(a.adresSurowy("x.png")).toBe("/api/files/abc-1/download?inline=1");
    expect(a.adresPobrania("x.png")).toBe("/api/files/abc-1/download");
    expect(a.adresHtml).toBeUndefined();
  });

  it("Chmura", () => {
    const a = adapterZrodla({ rodzaj: "chmura", kontekst: "" });
    expect(a.adresSurowy("/Dokumenty/a b.png")).toBe("/api/cloud/pobierz?path=%2FDokumenty%2Fa+b.png&inline=1");
    expect(a.adresPobrania("/a.txt")).toBe("/api/cloud/pobierz?path=%2Fa.txt");
    expect(a.adresHtml).toBeUndefined();
  });

  it("projekt Kodu: odczyt bajtów z /pobierz", () => {
    const a = adapterZrodla({ rodzaj: "projektKodu", kontekst: "sklep demo" });
    expect(a.adresSurowy("logo.png")).toBe("/api/kod/projekty/sklep%20demo/pobierz?sciezka=logo.png");
    expect(a.adresPobrania("a b.txt")).toBe("/api/kod/projekty/sklep%20demo/pobierz?sciezka=a%20b.txt");
  });

  it("projekt Kodu: HTML pod podpisanym adresem z serwera (ramka nie niesie ciasteczek)", async () => {
    const wywolania = atrapaFetch(() => new Response(JSON.stringify({ adres: "/api/kod/podglad/123.uuid.podpis/sklep%20demo/", wygasa_za_s: 43200 })));
    const a = adapterZrodla({ rodzaj: "projektKodu", kontekst: "sklep demo" });
    expect(await a.adresHtml!("pages/index strony.html")).toBe(
      "/api/kod/podglad/123.uuid.podpis/sklep%20demo/pages/index%20strony.html",
    );
    expect(wywolania[0].url).toBe("/api/kod/projekty/sklep%20demo/podglad-adres");
  });

  it("projekt Kodu: brak adresu w odpowiedzi to błąd (podgląd wraca do srcdoc)", async () => {
    atrapaFetch(() => new Response("{}"));
    await expect(adapterZrodla({ rodzaj: "projektKodu", kontekst: "p" }).adresHtml!("a.html")).rejects.toBeInstanceOf(ApiError);
    atrapaFetch(() => new Response("{}", { status: 404 }));
    await expect(adapterZrodla({ rodzaj: "projektKodu", kontekst: "p" }).adresHtml!("a.html")).rejects.toBeInstanceOf(ApiError);
  });

  it("szkic strony: bez zapisu, przed pierwszym odczytem adres zapasowy", () => {
    const a = adapterZrodla({ rodzaj: "szkicStrony", kontekst: "moja-strona" });
    expect(a.adresSurowy("css/a.css")).toBe("/api/strony/moja-strona/pliki/css/a.css");
    expect(a.zapisz).toBeUndefined();
  });
});

describe("adapterZrodla – odczyt", () => {
  it("pobiera bajty z nagłówkiem aplikacji", async () => {
    const wywolania = atrapaFetch(() => new Response(new Uint8Array([1, 2, 3])));
    const dane = await adapterZrodla({ rodzaj: "plikiRozmow", kontekst: "1" }).pobierz("a");
    expect(new Uint8Array(dane)).toEqual(new Uint8Array([1, 2, 3]));
    expect(new Headers(wywolania[0].init.headers).get("X-Nexus-Request")).toBe("1");
  });

  it("ucina fragment do limitu i oznacza go jako ucięty", async () => {
    atrapaFetch(() => new Response(new Uint8Array(100).fill(65)));
    const wynik = await adapterZrodla({ rodzaj: "plikiRozmow", kontekst: "1" }).pobierzFragment("a", 10);
    expect(wynik.obciety).toBe(true);
    expect(wynik.dane.byteLength).toBe(10);
  });

  it("krótki plik nie jest ucięty", async () => {
    atrapaFetch(() => new Response(new Uint8Array(5)));
    const wynik = await adapterZrodla({ rodzaj: "plikiRozmow", kontekst: "1" }).pobierzFragment("a", 10);
    expect(wynik.obciety).toBe(false);
    expect(wynik.dane.byteLength).toBe(5);
  });

  it("błąd sieci to ApiError ze statusem 0 i polskim komunikatem", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const blad = await adapterZrodla({ rodzaj: "plikiRozmow", kontekst: "1" })
      .pobierz("a")
      .catch((e) => e);
    expect(blad).toBeInstanceOf(ApiError);
    expect(blad.status).toBe(0);
    expect(komunikatBledu(blad)).toMatch(/Brak połączenia/);
  });

  it("404 daje komunikat o braku pliku", async () => {
    atrapaFetch(() => new Response(JSON.stringify({ detail: "x" }), { status: 404 }));
    const blad = await adapterZrodla({ rodzaj: "projektKodu", kontekst: "p" })
      .pobierz("a")
      .catch((e) => e);
    expect(komunikatBledu(blad)).toMatch(/Nie znaleziono pliku/);
  });

  describe("szkic strony – adres podglądu z tokenem", () => {
    const PODGLAD = "/api/strony/s/podglad/tok1/";
    const odpowiedzPodgladu = (url: string, token = "tok1") =>
      url === "/api/strony/s"
        ? new Response(JSON.stringify({ preview_url: `/api/strony/s/podglad/${token}/` }))
        : null;

    it.each(["logo.png", "zdjecie.jpg", "umowa.pdf", "strona.html"])("%s czytany spod adresu podglądu, nie z /pliki/", async (plik) => {
      const w = atrapaFetch((url) => odpowiedzPodgladu(url) ?? new Response(new Uint8Array([137, 80, 78, 71])));
      const dane = await adapterZrodla({ rodzaj: "szkicStrony", kontekst: "s" }).pobierz(plik);
      expect(new Uint8Array(dane)).toEqual(new Uint8Array([137, 80, 78, 71]));
      expect(w.map((x) => x.url)).toEqual(["/api/strony/s", `${PODGLAD}${plik}`]);
      expect(w.some((x) => x.url.includes("/pliki/"))).toBe(false);
    });

    it("ścieżki z podkatalogiem i znakami specjalnymi są kodowane segmentami", async () => {
      const w = atrapaFetch((url) => odpowiedzPodgladu(url) ?? new Response("x"));
      await adapterZrodla({ rodzaj: "szkicStrony", kontekst: "s" }).pobierz("img/moje zdjęcie.jpg");
      expect(w[1].url).toBe(`${PODGLAD}img/moje%20zdj%C4%99cie.jpg`);
    });

    it("adres podglądu jest pobierany raz, a potem służy adresowi synchronicznemu i pobraniu", async () => {
      const w = atrapaFetch((url) => odpowiedzPodgladu(url) ?? new Response("x"));
      const a = adapterZrodla({ rodzaj: "szkicStrony", kontekst: "s" });
      await a.pobierz("logo.png");
      await a.pobierz("umowa.pdf");
      expect(w.filter((x) => x.url === "/api/strony/s")).toHaveLength(1);
      expect(a.adresPobrania("logo.png")).toBe(`${PODGLAD}logo.png`);
      expect(a.adresSurowy("a b.mp3")).toBe(`${PODGLAD}a%20b.mp3`);
    });

    it("403 (wygasły token): adres pobrany ponownie jeden raz, odczyt powtórzony", async () => {
      let numer = 0;
      const w = atrapaFetch((url) => {
        if (url === "/api/strony/s") return odpowiedzPodgladu(url, numer++ === 0 ? "stary" : "nowy")!;
        return url.includes("/stary/") ? new Response("wygasł", { status: 403 }) : new Response("ok");
      });
      const dane = await adapterZrodla({ rodzaj: "szkicStrony", kontekst: "s" }).pobierz("logo.png");
      expect(dekodujTekst(dane)).toBe("ok");
      expect(w.map((x) => x.url)).toEqual([
        "/api/strony/s",
        "/api/strony/s/podglad/stary/logo.png",
        "/api/strony/s",
        "/api/strony/s/podglad/nowy/logo.png",
      ]);
    });

    it("ponowny 403 po odświeżeniu adresu kończy się błędem, bez pętli", async () => {
      const w = atrapaFetch((url) => odpowiedzPodgladu(url) ?? new Response("x", { status: 403 }));
      const blad = await adapterZrodla({ rodzaj: "szkicStrony", kontekst: "s" }).pobierz("a.png").catch((e) => e);
      expect(blad).toBeInstanceOf(ApiError);
      expect(blad.status).toBe(403);
      expect(w).toHaveLength(4);
    });

    it("adresHtml i adresBezposredni dają adres serwera ze świeżym tokenem", async () => {
      atrapaFetch((url) => odpowiedzPodgladu(url) ?? new Response("x"));
      const a = adapterZrodla({ rodzaj: "szkicStrony", kontekst: "s" });
      expect(await a.adresHtml!("index.html")).toBe(`${PODGLAD}index.html`);
      expect(await a.adresBezposredni!("film.mp4")).toBe(`${PODGLAD}film.mp4`);
    });

    it("brak preview_url w odpowiedzi to błąd", async () => {
      atrapaFetch(() => new Response("{}"));
      await expect(adapterZrodla({ rodzaj: "szkicStrony", kontekst: "s" }).pobierz("a.png")).rejects.toBeInstanceOf(ApiError);
    });
  });
});

describe("adapterZrodla – zapis", () => {
  it("Kod: PUT z JSON {tresc} i nagłówkiem If-Match", async () => {
    const w = atrapaFetch(() => new Response(JSON.stringify({ sha256: "nowy", rozmiar: 3 })));
    const wynik = await adapterZrodla({ rodzaj: "projektKodu", kontekst: "p" }).zapisz!("src/a.py", "abc", "stary");
    expect(wynik.sha256).toBe("nowy");
    expect(w[0].url).toBe("/api/kod/projekty/p/plik?sciezka=src%2Fa.py");
    expect(w[0].init.method).toBe("PUT");
    const naglowki = new Headers(w[0].init.headers);
    expect(naglowki.get("If-Match")).toBe("stary");
    expect(naglowki.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(w[0].init.body))).toEqual({ tresc: "abc" });
  });

  it("Pliki: PUT /api/files/{id}/tresc z surowymi bajtami pliku (serwer zapisuje treść żądania 1:1)", async () => {
    const w = atrapaFetch(() => new Response("{}"));
    const wynik = await adapterZrodla({ rodzaj: "plikiRozmow", kontekst: "f1" }).zapisz!("a.txt", "zażółć", "s");
    expect(w[0].url).toBe("/api/files/f1/tresc");
    expect(new Headers(w[0].init.headers).get("If-Match")).toBe("s");
    expect(new Headers(w[0].init.headers).get("Content-Type")).toBe("application/octet-stream");
    expect(new TextDecoder().decode(w[0].init.body as Uint8Array)).toBe("zażółć");
    // brak skrótu w odpowiedzi – liczony z wysłanych bajtów
    expect(wynik.sha256).toBe(await sha256Hex(kodujTekst("zażółć")));
  });

  it("Chmura: PUT /api/cloud/plik?path= z If-Match i surowymi bajtami", async () => {
    const w = atrapaFetch(() => new Response("{}"));
    await adapterZrodla({ rodzaj: "chmura", kontekst: "" }).zapisz!("/Dok/a.md", "zażółć", "s");
    expect(w[0].url).toBe("/api/cloud/plik?path=%2FDok%2Fa.md");
    expect(new Headers(w[0].init.headers).get("If-Match")).toBe("s");
    expect(new TextDecoder().decode(w[0].init.body as Uint8Array)).toBe("zażółć");
  });

  it("412 rzuca KonfliktWersji z wersją serwera", async () => {
    atrapaFetch(() => new Response(JSON.stringify({ wersja_serwera: "inna treść", sha256: "abc" }), { status: 412 }));
    const blad = await adapterZrodla({ rodzaj: "projektKodu", kontekst: "p" })
      .zapisz!("a", "x", "s")
      .catch((e) => e);
    expect(blad).toBeInstanceOf(KonfliktWersji);
    expect(blad.wersjaSerwera).toBe("inna treść");
    expect(blad.sha256).toBe("abc");
  });

  it("409 rzuca ZajetyProjekt", async () => {
    atrapaFetch(() => new Response("{}", { status: 409 }));
    const blad = await adapterZrodla({ rodzaj: "projektKodu", kontekst: "p" })
      .zapisz!("a", "x", "s")
      .catch((e) => e);
    expect(blad).toBeInstanceOf(ZajetyProjekt);
    expect(komunikatBledu(blad)).toBe("W projekcie trwa praca agenta – zapis po jej zakończeniu.");
  });
});

describe("sha256Hex i kodowanie", () => {
  it("liczy skrót SHA-256 bajtów", async () => {
    expect(await sha256Hex(kodujTekst("abc"))).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("zachowuje BOM i odrzuca niepoprawny UTF-8", () => {
    expect(dekodujTekst(new Uint8Array([0xef, 0xbb, 0xbf, 0x61]))).toBe("﻿a");
    expect(dekodujTekst(new Uint8Array([0xff, 0xfe, 0x00]))).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
