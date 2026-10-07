// Klient API Danaco Nexus: zapytania JSON, przesyłanie plików z postępem, strumień zdarzeń.

import { adresLogowania } from "./kontoHome";
import { daneWejscia } from "./lejek/wejscie";
import { BRAK_POLACZENIA, czyBladSieci, komunikatHttp, zglosSiec } from "./bledy";
import { odpowiedzBrakuSrodkow, oznaczBrakSrodkow } from "./platnosci/brakSrodkow";
import { fetchEventStream } from "./shell/sse";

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
      /** Odmowa kroku przeglądarki dla konta próbnego: kod i cel przejścia do planów (pole `data` z serwera). */
      data?: OdmowaKroku;
      /** Prośba agenta o zaznaczenie obiektu myszką (narzędzie ask_user_selection). */
      zaznaczenie?: ProsbaZaznaczenia;
    }
  | { kind: "notice"; text: string }
  /** Wiadomość dopisana w trakcie pracy: czeka na przerwę między krokami albo już odebrana. */
  | { kind: "dopisek"; id: number; text: string; files: FileInfo[]; stan: "oczekuje" | "przekazana" | "odebrana" };

/** Dane odmowy kroku `browser_*` dla konta próbnego: `kod` to „gosc”, `plany` to adres planów. */
export interface OdmowaKroku {
  kod?: string;
  plany?: string;
}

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

export interface ConversationDetail {
  id: string;
  title: string;
  turns: Turn[];
  files: FileInfo[];
  active_run: { id: string; status: string } | null;
  incognito?: boolean;
  incognito_bezczynnosc_min?: number;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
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
  try {
    const data = await response.json();
    if (typeof data.detail === "string") return data.detail;
  } catch {
    /* odpowiedź bez treści JSON */
  }
  return null;
}

/** Wyjątek dla odpowiedzi HTTP z błędem; odmowę z braku środków zapamiętuje dla banera błędu. */
export async function bladOdpowiedzi(response: Response): Promise<ApiError> {
  const blad = new ApiError(response.status, komunikatHttp(response.status, await szczegolBledu(response)));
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

/**
 * Źródło pierwszego wejścia dla konta, które właśnie powstało (plan lejka S17): parametry
 * kampanii i odsyłacz z migawki karty (src/lejek/wejscie.ts). Serwer zapisuje je tylko przy
 * włączonym ustawieniu; błąd pomiaru nie przerywa wejścia ani rejestracji.
 */
export async function wyslijZrodloWejscia(): Promise<void> {
  const dane = daneWejscia();
  if (!dane) return;
  try {
    // keepalive: przejście na inną stronę tuż po rejestracji nie przerywa wysyłki.
    await apiFetch("/api/lejek/zrodlo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dane),
      keepalive: true,
    });
  } catch {
    /* pomiar nikogo nie zatrzymuje */
  }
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
  me: () => request<{ username: string; cloud_url?: string; gosc?: string }>("GET", "/api/auth/me"),
  // Wejście bez rejestracji: serwer zakłada własne konto próbne i wydaje sesję.
  gosc: async () => {
    const wynik = await request<{ username: string; gosc: string }>("POST", "/api/auth/gosc");
    void wyslijZrodloWejscia();
    return wynik;
  },
  /** `wyloguj` to adres wylogowania w Nexus Home (pusty dla konta próbnego i administratora bez Home). */
  logout: () => request<{ ok: boolean; wyloguj: string }>("POST", "/api/auth/logout"),
  conversations: () => request<ConversationSummary[]>("GET", "/api/conversations"),
  createConversation: (opcje: { incognito?: boolean } = {}) =>
    request<ConversationSummary>("POST", "/api/conversations", opcje.incognito ? { incognito: true } : {}),
  conversation: (id: string) => request<ConversationDetail>("GET", `/api/conversations/${id}`),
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

export const EVENT_TYPES = [
  "run.started",
  "text.block",
  "text.delta",
  "thinking.delta",
  "tool.pending",
  "tool.started",
  "tool.progress",
  "tool.finished",
  "notice",
  // Wiadomość dopisana w trakcie pracy i chwila, w której agent ją odebrał (nexus.dopiski).
  "dopisek",
  "dopisek.odebrany",
  // Prośba agenta o zaznaczenie obiektu myszką (ask_user_selection).
  "zaznaczenie",
  "run.completed",
  "run.failed",
  "run.cancelled",
];
export const FINAL_EVENTS = new Set(["run.completed", "run.failed", "run.cancelled"]);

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
  const types = new Set(EVENT_TYPES);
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
