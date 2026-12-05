// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/errors-api.test.ts
// Responsibility:   Implements errors-api.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Komunikaty błędów dla klienta: brak sieci i awaria serwera mówią po
// polsku, co się stało i co zrobić; klient nie widzi treści wyjątków przeglądarki ani serwera.

import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest, ApiError } from "../api";
import { call, describe as opisz } from "../modules/_office/http";
import { requestJson, errorText } from "../modules/_creative/http";
import { request as zapytanieAgentow } from "../modules/agents/api";
import { researchApi } from "../modules/research/api";
import {
  BLAD_OGOLNY,
  BRAK_POLACZENIA,
  komunikatDlaKlienta,
  komunikatHttp,
  nasluchujSieci,
  SERWER_NIE_ODPOWIADA,
} from "../errors";

afterEach(() => vi.unstubAllGlobals());

function siecPada() {
  vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
}

function odpowiedz(status: number, tresc?: unknown, typ = "application/json") {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(tresc === undefined ? "" : typeof tresc === "string" ? tresc : JSON.stringify(tresc), { status, headers: { "content-type": typ } })),
  );
}

describe("brak sieci", () => {
  it("apiRequest zamienia „Failed to fetch” na komunikat po polsku", async () => {
    siecPada();
    const blad = await apiRequest("GET", "/api/x").catch((wyjatek: unknown) => wyjatek);
    expect(blad).toBeInstanceOf(ApiError);
    expect((blad as ApiError).message).toBe("Brak połączenia z serwerem. Sprawdź internet – spróbujemy ponownie.");
    expect((blad as ApiError).message).not.toMatch(/fetch/i);
  });

  it("ten sam komunikat dają klienty modułów Poczta/Pliki i Strony/Obrazy", async () => {
    siecPada();
    await expect(call("GET", "/api/storage/directories")).rejects.toMatchObject({ message: BRAK_POLACZENIA });
    await expect(requestJson("GET", "/api/pages")).rejects.toMatchObject({ message: BRAK_POLACZENIA });
  });

  it("przerwanie żądania (AbortError) nie jest brakiem sieci", async () => {
    const przerwanie = new DOMException("Przerwano", "AbortError");
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(przerwanie)));
    await expect(call("GET", "/api/x")).rejects.toBe(przerwanie);
  });

  it("zgłasza pasekowi brak połączenia, a pierwsze udane zapytanie go gasi", async () => {
    // Stan sieci jest wspólny dla modułu: poprzednie testy mogły zostawić go w „brak połączenia”.
    odpowiedz(200, { ok: true });
    await apiRequest("GET", "/api/x");
    const stany: boolean[] = [];
    const odpiecie = nasluchujSieci((dziala) => stany.push(dziala));
    siecPada();
    await apiRequest("GET", "/api/x").catch(() => undefined);
    odpowiedz(200, { ok: true });
    await apiRequest("GET", "/api/x");
    odpiecie();
    expect(stany).toEqual([false, true]);
  });
});

describe("pozostałe klienty HTTP modułów", () => {
  it("Agenci i Badania też zamieniają brak sieci i awarię serwera na komunikaty po polsku", async () => {
    siecPada();
    await expect(zapytanieAgentow("GET", "/api/agents/tasks")).rejects.toMatchObject({ message: BRAK_POLACZENIA });
    await expect(researchApi.collections()).rejects.toMatchObject({ message: BRAK_POLACZENIA });

    odpowiedz(500, "Internal Server Error", "text/plain");
    await expect(zapytanieAgentow("GET", "/api/agents/tasks")).rejects.toMatchObject({ message: SERWER_NIE_ODPOWIADA });
    await expect(researchApi.collections()).rejects.toMatchObject({ message: SERWER_NIE_ODPOWIADA });
  });
});

describe("awaria serwera", () => {
  it("kod 500 bez treści to „Serwer chwilowo nie odpowiada”", async () => {
    odpowiedz(500, "Internal Server Error", "text/plain");
    await expect(apiRequest("GET", "/api/x")).rejects.toMatchObject({ message: SERWER_NIE_ODPOWIADA, status: 500 });
  });

  it("kod 502 ze stroną błędu proxy (HTML) też", async () => {
    odpowiedz(502, "<html><body>Bad Gateway</body></html>", "text/html");
    await expect(requestJson("GET", "/api/x")).rejects.toMatchObject({ message: SERWER_NIE_ODPOWIADA });
  });

  it("kod 500 nie pokazuje treści wyjątku z serwera", async () => {
    odpowiedz(500, { detail: "Traceback: KeyError 'x' in /opt/test-project/app.py" });
    const blad = await call("GET", "/api/x").catch((wyjatek: unknown) => wyjatek);
    expect((blad as Error).message).toBe(SERWER_NIE_ODPOWIADA);
  });

  it("komunikat po polsku z serwera przy 4xx i 503 zostaje", async () => {
    odpowiedz(409, { detail: "Plan Osobisty pozwala na 4 zadania naraz." });
    await expect(apiRequest("POST", "/api/x", {})).rejects.toMatchObject({ message: "Plan Osobisty pozwala na 4 zadania naraz." });
    odpowiedz(503, { detail: "Poczta jest chwilowo niedostępna." });
    await expect(call("GET", "/api/x")).rejects.toMatchObject({ message: "Poczta jest chwilowo niedostępna." });
  });

  it("walidacja (422) nie pokazuje angielskich komunikatów pól", async () => {
    odpowiedz(422, { detail: [{ msg: "Field required", loc: ["body", "x"] }] });
    const blad = await requestJson("POST", "/api/x", {}).catch((wyjatek: unknown) => wyjatek);
    expect((blad as Error).message).not.toMatch(/required/i);
    expect((blad as Error).message).toBe("Dane są nieprawidłowe. Sprawdź je i spróbuj ponownie.");
  });
});

describe("komunikatDlaKlienta", () => {
  it("nie oddaje surowej treści wyjątków przeglądarki i bibliotek", () => {
    expect(komunikatDlaKlienta(new TypeError("Failed to fetch"))).toBe(BRAK_POLACZENIA);
    expect(komunikatDlaKlienta(new Error("HTTP 500"))).toBe(BLAD_OGOLNY);
    expect(komunikatDlaKlienta(new SyntaxError("Unexpected token < in JSON"))).toBe(BLAD_OGOLNY);
    expect(komunikatDlaKlienta("coś tekstowego")).toBe(BLAD_OGOLNY);
  });

  it("zachowuje polskie komunikaty własne i z ApiError", () => {
    expect(komunikatDlaKlienta(new Error("Nie udało się odtworzyć odpowiedzi."))).toBe("Nie udało się odtworzyć odpowiedzi.");
    expect(komunikatDlaKlienta(new ApiError(409, "Plan pozwala na 4 zadania."))).toBe("Plan pozwala na 4 zadania.");
  });

  it("wspólne opisy błędów modułów korzystają z tej samej reguły", () => {
    expect(opisz(new TypeError("Failed to fetch"))).toBe(BRAK_POLACZENIA);
    expect(errorText(new Error("NetworkError when attempting to fetch resource."))).toBe(BLAD_OGOLNY);
  });

  it("komunikatHttp: 5xx bez treści i 500 to komunikat serwera, 4xx bez treści zostaje z kodem", () => {
    expect(komunikatHttp(504, null)).toBe(SERWER_NIE_ODPOWIADA);
    expect(komunikatHttp(500, "cokolwiek")).toBe(SERWER_NIE_ODPOWIADA);
    expect(komunikatHttp(404, null)).toBe("Błąd serwera (404)");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
