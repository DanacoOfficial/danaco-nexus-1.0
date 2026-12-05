// Wygenerowano przez tools/nexus/events-sse/generate.py ze events-sse.json; nie edytować ręcznie.

export const EVENT_TYPES = [
  "run.started",
  "text.delta",
  "text.block",
  "thinking.delta",
  "tool.pending",
  "tool.started",
  "tool.progress",
  "tool.finished",
  "notice",
  "dopisek",
  "dopisek.odebrany",
  "zaznaczenie",
  "run.completed",
  "run.failed",
  "run.cancelled",
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

export const FINAL_EVENTS: ReadonlySet<string> = new Set([
  "run.completed",
  "run.failed",
  "run.cancelled",
]);

/** Początek przebiegu. */
export interface DaneRunStarted {
  mode?: string;
}

/** Kolejny fragment odpowiedzi. */
export interface DaneTextDelta {
  text: string;
  parent_tool_use_id?: string;
}

/** Granica bloku tekstu. */
export interface DaneTextBlock {
  parent_tool_use_id?: string;
}

/** Fragment rozumowania agenta. */
export interface DaneThinkingDelta {
  text: string;
}

/** Agent przygotowuje wywołanie narzędzia. */
export interface DaneToolPending {
  name: string;
}

/** Początek wywołania narzędzia. */
export interface DaneToolStarted {
  tool_use_id: string;
  name: string;
  input: Record<string, unknown>;
  parent_tool_use_id?: string;
  agent?: Record<string, unknown>;
}

/** Postęp narzędzia. */
export interface DaneToolProgress {
  tool_use_id: string;
  name?: string;
  text: string;
}

/** Koniec wywołania narzędzia. */
export interface DaneToolFinished {
  tool_use_id: string;
  name: string;
  status: "done" | "error" | "cancelled";
  summary: string;
  files: unknown[];
  duration_ms: number;
  parent_tool_use_id?: string;
  data?: Record<string, unknown>;
}

/** Komunikat dla użytkownika (na przykład wznowienie na streszczeniu rozmowy). */
export interface DaneNotice {
  text: string;
}

/** Wiadomość dopisana w trakcie pracy. */
export interface DaneDopisek {
  id: number;
  text: string;
  files: unknown[];
  stan: "oczekuje" | "przekazana" | "odebrana";
}

/** Agent odebrał dopisek. */
export interface DaneDopisekOdebrany {
  id: number;
}

/** Prośba agenta o zaznaczenie obiektu myszką (ask_user_selection). */
export interface DaneZaznaczenie {
  id: string;
  plik: Record<string, unknown>;
  szerokosc: number;
  wysokosc: number;
  rodzaj: "zdjecie" | "film";
  pytanie: string;
}

/** Przebieg zakończony powodzeniem. */
export interface DaneRunCompleted {
  error: string;
  usage: Record<string, unknown>;
  saldo?: number;
}

/** Przebieg zakończony błędem. */
export interface DaneRunFailed {
  error: string;
  usage: Record<string, unknown>;
  saldo?: number;
}

/** Przebieg anulowany. */
export interface DaneRunCancelled {
  error: string;
  usage: Record<string, unknown>;
  saldo?: number;
}

export interface EventData {
  "run.started": DaneRunStarted;
  "text.delta": DaneTextDelta;
  "text.block": DaneTextBlock;
  "thinking.delta": DaneThinkingDelta;
  "tool.pending": DaneToolPending;
  "tool.started": DaneToolStarted;
  "tool.progress": DaneToolProgress;
  "tool.finished": DaneToolFinished;
  "notice": DaneNotice;
  "dopisek": DaneDopisek;
  "dopisek.odebrany": DaneDopisekOdebrany;
  "zaznaczenie": DaneZaznaczenie;
  "run.completed": DaneRunCompleted;
  "run.failed": DaneRunFailed;
  "run.cancelled": DaneRunCancelled;
}
