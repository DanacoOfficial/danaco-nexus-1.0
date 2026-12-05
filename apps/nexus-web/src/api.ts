// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/api.ts
// Responsibility:   Implements api.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Klient API Danaco Nexus: zapytania JSON, przesyłanie plików z postępem, strumień zdarzeń.

import { adresLogowania } from "./account-home";
import { BRAK_POLACZENIA, czyBladSieci, komunikatHttp, zglosSiec } from "./errors";
import { odpowiedzBrakuSrodkow, oznaczBrakSrodkow } from "./payments/missing-funds";
import { fetchEventStream } from "./shell/sse";
import { EVENT_TYPES, FINAL_EVENTS } from "./events-sse";

export interface FileInfo {
  id: string;
  name: string;
  mime: string;
  size: number;
  origin?: string;
  created_at?: string;
  indexed?: boolean;
  description?: string;
}

export interface ConversationSummary {
  id: string;
  title: string;
  updated_at: string;
  active: boolean;
  /** Rozmowa incognito: poza listą i historią, znika po zakończeniu albo bezczynności. */
  incognito?: boolean;
  /** Po tylu minutach bez aktywności rozmowa incognito znika (tylko dla incognito). */
  incognito_bezczynnosc_min?: number;
}

export type TurnItem =
  | { kind: "text"; text: string }
  | { kind: "thinking"; text: string }
  | {
      kind: "tool";
      tool_use_id: string;
      name: string;
      status: string;
      summary: string;
      duration_ms?: number;
      files: FileInfo[];
      progress?: string;
      input?: Record<string, unknown>;
      /** Prośba agenta o zaznaczenie obiektu myszką (narzędzie ask_user_selection). */
      zaznaczenie?: ProsbaZaznaczenia;
    }
  | { kind: "notice"; text: string }
  /** Wiadomość dopisana w trakcie pracy: czeka na przerwę między krokami albo już odebrana. */
  | { kind: "dopisek"; id: number; text: string; files: FileInfo[]; stan: "oczekuje" | "przekazana" | "odebrana" };

/** Prośba o zaznaczenie obiektu: obraz albo film i jego wymiary w pikselach oryginału. */
export interface ProsbaZaznaczenia {
  id: string;
  plik: FileInfo;
  szerokosc: number;
  wysokosc: number;
  rodzaj: "zdjecie" | "film";
  pytanie: string;
}

export interface UserTurn {
  type: "user";
  id: number | string;
  text: string;
  files: FileInfo[];
  run_id?: string | null;
  created_at: string;
  voice?: boolean;
}

export interface AssistantTurn {
  type: "assistant";
  run_id: string | null;
  items: TurnItem[];
  status: string;
  error: string;
  created_at: string;
}

export type Turn = UserTurn | AssistantTurn;

/** Stan zadania: oczekujące podaje miejsce w kolejce, rozpoczęte — ile czekało na start. */
export interface RunInfo {
  id: string;
  status: string;
  error: string;
  conversation_id: string;
  pozycja?: number | null;
  oczekiwanie_s?: number | null;
}

/**
 * Odpowiedź na wysłanie wiadomości. Rozmowa z pracującym agentem nie odmawia: wiadomość
 * staje się dopiskiem do trwającego zadania (`dopisek`) albo dołącza do zadania w kolejce
 * (`dolaczona`); w obu przypadkach nowe zadanie nie powstaje.
 */
export interface WyslanaWiadomosc {
  run_id: string;
  dopisek?: number;
  dolaczona?: boolean;
}

/**
 * Stan stronicowania historii: `najstarszy` to numer najstarszej wiadomości w odpowiedzi (kursor
 * do prośby o poprzednią stronę), `ma_wiecej` — czy przed nią są jeszcze starsze.
 */
export interface HistoriaRozmowy {
  ma_wiecej: boolean;
  najstarszy: number | null;
}

export interface ConversationDetail {
  id: string;
  title: string;
  turns: Turn[];
  files: FileInfo[];
  active_run: { id: string; status: string } | null;
  /** Brak u serwera sprzed stronicowania: wtedy tury są kompletne. */
  historia?: HistoriaRozmowy;
  incognito?: boolean;
  incognito_bezczynnosc_min?: number;
}

/** Wielkość strony listy rozmów; odświeżenie listy prosi o tyle, ile użytkownik już wczytał. */
export const STRONA_LISTY_ROZMOW = 100;

/** Kursor listy rozmów: czas ostatniej zmiany i identyfikator ostatniej wczytanej pozycji. */
export interface KursorListy {
  przedCzas: string;
  przedId: string;
}

/** Parametry prośby o historię: `przed` – poprzednia strona, `od` – wszystko od wskazanej wiadomości. */
export interface OpcjeHistorii {
  przed?: number;
  od?: number;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    /** Kod odmowy z treści odpowiedzi (na przykład `wymagany_plan_z_asystentem`) i adres wyboru planu. */
    public kod = "",
    public plany = "",
  ) {
    super(message);
  }
}

/** Zamienia wyjątek z `fetch` na `ApiError` z polskim komunikatem o braku sieci (kod 0).
 *
 * Inne wyjątki (np. przerwanie przez `AbortSignal`) przechodzą bez zmian. Wspólne dla
 * wszystkich klientów HTTP aplikacji, żeby brak sieci wyglądał wszędzie tak samo.
 */
export function bladPolaczenia(blad: unknown): unknown {
  if (!czyBladSieci(blad)) return blad;
  zglosSiec(false);
  return new ApiError(0, BRAK_POLACZENIA);
}

/** Treść błędu z odpowiedzi HTTP: `detail` podany jako tekst albo brak.
 *
 * Komunikaty walidacji (`detail` jako lista, np. „Field required”) są po angielsku i opisują
 * pola formularza, więc nie idą do klienta: `komunikatHttp` daje wtedy zdanie po polsku.
 */
export async function szczegolBledu(response: Response): Promise<string | null> {
  return (await trescBledu(response)).detail;
}

async function trescBledu(response: Response): Promise<{ detail: string | null; kod: string; plany: string }> {
  try {
    const data = await response.json();
    return {
      detail: typeof data.detail === "string" ? data.detail : null,
      kod: typeof data.kod === "string" ? data.kod : "",
      plany: typeof data.plany === "string" ? data.plany : "",
    };
  } catch {
    return { detail: null, kod: "", plany: "" };
  }
}

/** Wyjątek dla odpowiedzi HTTP z błędem; odmowę z braku środków zapamiętuje dla banera błędu. */
export async function bladOdpowiedzi(response: Response): Promise<ApiError> {
  const { detail, kod, plany } = await trescBledu(response);
  const blad = new ApiError(response.status, komunikatHttp(response.status, detail), kod, plany);
  if (odpowiedzBrakuSrodkow(response)) oznaczBrakSrodkow(blad.message);
  return blad;
}

const APP_HEADER = { "X-Nexus-Request": "1" };

// Tryb klucza urządzenia (panel osadzony w rozszerzeniu, Nexus Desktop, Android): zamiast
// ciasteczka sesji każde żądanie niesie nagłówek Authorization: Bearer nxd_….
let deviceToken: string | null = null;

export function setDeviceToken(token: string | null): void {
  deviceToken = token;
}

export function usesDeviceToken(): boolean {
  return deviceToken !== null;
}

/** Nagłówki uwierzytelnienia dla bieżącego trybu (ciasteczko + CSRF albo klucz urządzenia). */
export function authHeaders(): Record<string, string> {
  return deviceToken ? { Authorization: `Bearer ${deviceToken}` } : { ...APP_HEADER };
}

/** fetch z uwierzytelnieniem Nexusa – do użycia także przez moduły. */
export function apiFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  for (const [name, value] of Object.entries(authHeaders())) headers.set(name, value);
  return fetch(url, { ...init, headers, credentials: deviceToken ? "omit" : "same-origin" });
}

export async function apiRequest<T>(method: string, url: string, body?: unknown): Promise<T> {
  return request<T>(method, url, body);
}

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await apiFetch(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (blad) {
    throw bladPolaczenia(blad);
  }
  zglosSiec(true);
  if (!response.ok) {
    throw await bladOdpowiedzi(response);
  }
  return (await response.json()) as T;
}

export interface VoiceConfig {
  available: boolean;
  voices: { id: string; name: string }[];
  default_voice: string;
}

/** Rozpoznanie nagranej wypowiedzi (rozmowa głosowa). */
export async function transcribeAudio(audio: Blob, signal?: AbortSignal): Promise<string> {
  const form = new FormData();
  const extension = audio.type.includes("mp4") ? "m4a" : audio.type.includes("ogg") ? "ogg" : "webm";
  form.append("audio", audio, `wypowiedz.${extension}`);
  form.append("language", "pl");
  const response = await apiFetch("/api/voice/transcribe", {
    method: "POST",
    body: form,
    signal,
  });
  if (!response.ok) throw new ApiError(response.status, `Rozpoznawanie mowy nie powiodło się (${response.status})`);
  return ((await response.json()) as { text: string }).text;
}

/** Synteza mowy (WAV) wybranym głosem. */
export async function speakText(text: string, voice: string, signal?: AbortSignal): Promise<Blob> {
  const response = await apiFetch("/api/voice/speak", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, voice }),
    signal,
  });
  if (!response.ok) throw new ApiError(response.status, `Synteza mowy nie powiodła się (${response.status})`);
  return response.blob();
}

export const api = {
  me: () => request<{ username: string; cloud_url?: string }>("GET", "/api/auth/me"),
  /** `wyloguj` to adres wylogowania w Nexus Home (pusty dla administratora bez Home). */
  logout: () => request<{ ok: boolean; wyloguj: string }>("POST", "/api/auth/logout"),
  /** Strona listy rozmów od najnowszej; kolejną daje kursor z ostatniej pozycji poprzedniej. */
  conversations: (limit = STRONA_LISTY_ROZMOW, kursor?: KursorListy) => {
    // Pierwsza strona w domyślnym rozmiarze to zwykły adres listy, bez zapytania.
    const parametry = new URLSearchParams();
    if (limit !== STRONA_LISTY_ROZMOW) parametry.set("limit", String(limit));
    if (kursor) {
      parametry.set("przed_czas", kursor.przedCzas);
      parametry.set("przed_id", kursor.przedId);
    }
    const zapytanie = parametry.toString();
    return request<ConversationSummary[]>("GET", `/api/conversations${zapytanie ? `?${zapytanie}` : ""}`);
  },
  createConversation: (opcje: { incognito?: boolean } = {}) =>
    request<ConversationSummary>("POST", "/api/conversations", opcje.incognito ? { incognito: true } : {}),
  conversation: (id: string, opcje: OpcjeHistorii = {}) => {
    const parametry = new URLSearchParams();
    if (opcje.przed !== undefined) parametry.set("przed", String(opcje.przed));
    if (opcje.od !== undefined) parametry.set("od", String(opcje.od));
    const zapytanie = parametry.toString();
    return request<ConversationDetail>("GET", `/api/conversations/${id}${zapytanie ? `?${zapytanie}` : ""}`);
  },
  renameConversation: (id: string, title: string) =>
    request<{ id: string; title: string }>("PATCH", `/api/conversations/${id}`, { title }),
  deleteConversation: (id: string) => request<{ ok: boolean }>("DELETE", `/api/conversations/${id}`),
  sendMessage: (id: string, text: string, fileIds: string[], voice = false) =>
    request<WyslanaWiadomosc>("POST", `/api/conversations/${id}/messages`, { text, file_ids: fileIds, voice }),
  voiceConfig: () => request<VoiceConfig>("GET", "/api/voice/config"),
  cancelRun: (id: string) => request<{ status: string }>("POST", `/api/runs/${id}/cancel`),
  run: (id: string) => request<RunInfo>("GET", `/api/runs/${id}`),
};

export function downloadUrl(file: FileInfo, inline = false): string {
  return `/api/files/${file.id}/download${inline ? "?inline=1" : ""}`;
}

export function thumbnailUrl(file: FileInfo): string {
  return `/api/files/${file.id}/thumbnail`;
}

/** Przesyła plik z raportowaniem postępu (0–1). */
export function uploadFile(
  file: File,
  conversationId: string | null,
  onProgress: (fraction: number) => void,
): { promise: Promise<FileInfo>; abort: () => void } {
  const xhr = new XMLHttpRequest();
  const promise = new Promise<FileInfo>((resolve, reject) => {
    xhr.open("POST", "/api/files");
    xhr.withCredentials = !deviceToken;
    for (const [name, value] of Object.entries(authHeaders())) xhr.setRequestHeader(name, value);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(JSON.parse(xhr.responseText) as FileInfo);
      } else {
        let message = `Nie udało się przesłać pliku (${xhr.status})`;
        try {
          message = JSON.parse(xhr.responseText).detail ?? message;
        } catch {
          /* odpowiedź bez JSON */
        }
        reject(new ApiError(xhr.status, message));
      }
    };
    xhr.onerror = () => reject(new ApiError(0, "Błąd sieci podczas przesyłania pliku."));
    xhr.onabort = () => reject(new ApiError(0, "Przesyłanie anulowane."));
    const form = new FormData();
    form.append("file", file, file.name);
    if (conversationId) form.append("conversation_id", conversationId);
    xhr.send(form);
  });
  return { promise, abort: () => xhr.abort() };
}

export interface RunEvent {
  id: number;
  type: string;
  data: Record<string, unknown>;
}

// Typy zdarzeń pochodzą ze schematu narzedzia/zdarzenia-sse (jedno źródło dla serwera i klientów).
export { EVENT_TYPES, FINAL_EVENTS } from "./events-sse";
export type { EventData, EventType } from "./events-sse";

/**
 * Komunikat śledzących zadanie, gdy strumień zdarzeń padł na dobre (`onFatal` inny niż 401).
 * Wspólny dla czatu, modułów twórczych, modułu Kod i Badań — stąd „stan”, a nie „rozmowa”.
 */
export const UTRACONO_PODGLAD =
  "Utracono podgląd zadania. Widzisz ostatni zapisany stan – jeśli zadanie jeszcze trwa, odśwież stronę.";

/** Logowanie kontem Nexus Home z powrotem na bieżącą stronę (sesja wygasła w trakcie zadania). */
export function adresLogowaniaZPowrotem(): string {
  return adresLogowania(window.location.pathname + window.location.search);
}

export interface SubscribeOptions {
  /** Śledzenie skończyło się bez zdarzenia końcowego: 401 — sesja wygasła; inne — utracono podgląd. */
  onFatal?: (status: number) => void;
}

/**
 * Subskrybuje zdarzenia zadania przez fetch (jedna ścieżka dla sesji i klucza urządzenia):
 * wznawia połączenie od ostatniego zdarzenia (Last-Event-ID), a gdy to niemożliwe — woła `onFatal`.
 */
export function subscribeRun(
  runId: string,
  onEvent: (event: RunEvent) => void,
  options: SubscribeOptions = {},
): () => void {
  const types = new Set<string>(EVENT_TYPES);
  const stop = fetchEventStream(`/api/runs/${runId}/events`, {
    headers: authHeaders(),
    credentials: deviceToken ? "omit" : "same-origin",
    onMessage: (message) => {
      if (!types.has(message.event)) return;
      const event: RunEvent = { id: Number(message.id), type: message.event, data: JSON.parse(message.data) };
      onEvent(event);
      if (FINAL_EVENTS.has(event.type)) stop();
    },
    onFatal: options.onFatal,
  });
  return stop;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
