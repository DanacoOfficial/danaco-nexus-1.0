// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/_office/http.ts
// Responsibility:   Implements http.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Wspólny klient HTTP modułów Cloud, Poczta i Kalendarz (sesja przeglądarki + nagłówek CSRF).

import { ApiError, bladOdpowiedzi, bladPolaczenia } from "../../api";
import { komunikatDlaKlienta, zglosSiec } from "../../errors";

const APP_HEADER = { "X-Nexus-Request": "1" };

/** Zapytanie JSON do API Nexusa. */
export async function call<T>(method: string, url: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? APP_HEADER : { ...APP_HEADER, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (blad) {
    throw bladPolaczenia(blad);
  }
  zglosSiec(true);
  if (!response.ok) throw await bladOdpowiedzi(response);
  return (await response.json()) as T;
}

/** Parametry adresu (pomija puste wartości). */
export function qs(params: Record<string, string | number | boolean | null | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "" || value === false) continue;
    search.set(key, value === true ? "1" : String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

/** Wysyła surową treść (fragment pliku) z raportowaniem postępu (0–1). */
export function sendBlob(
  method: string,
  url: string,
  blob: Blob,
  onProgress?: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    xhr.setRequestHeader("X-Nexus-Request", "1");
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch {
          resolve(null);
        }
        return;
      }
      let message = `Błąd przesyłania (${xhr.status})`;
      try {
        message = JSON.parse(xhr.responseText).detail ?? message;
      } catch {
        /* odpowiedź bez JSON */
      }
      reject(new ApiError(xhr.status, message));
    };
    xhr.onerror = () => reject(new ApiError(0, "Błąd sieci podczas przesyłania."));
    xhr.onabort = () => reject(new ApiError(0, "Przesyłanie anulowane."));
    if (signal) {
      if (signal.aborted) {
        reject(new ApiError(0, "Przesyłanie anulowane."));
        return;
      }
      signal.addEventListener("abort", () => xhr.abort(), { once: true });
    }
    xhr.send(blob);
  });
}

/** Komunikat błędu do wyświetlenia: po polsku, bez treści wyjątków. */
export function describe(error: unknown): string {
  return komunikatDlaKlienta(error);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
