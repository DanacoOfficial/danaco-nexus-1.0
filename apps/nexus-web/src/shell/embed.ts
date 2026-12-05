// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/embed.ts
// Responsibility:   Implements embed.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Protokół trybu osadzonego (?widok=panel): komunikaty postMessage między panelem a rodzicem
// (rozszerzenie przeglądarki, Nexus Desktop, aplikacja Android).
//
// Rodzic -> panel: nexus:auth {token}, nexus:context {context}, nexus:prompt {text, send?}
// Panel -> rodzic: nexus:ready, nexus:insert {text}, nexus:copy {text}
//
// Pochodzenie: w ramce rodzicem jest wyłącznie strona rozszerzenia przeglądarki — z listy
// VITE_PANEL_PARENT_ORIGINS, gdy budowa ją podaje, a bez listy dowolne rozszerzenie. Strona WWW,
// która osadzi panel u siebie, nie przekaże mu klucza, kontekstu ani polecenia i nie dostanie
// odpowiedzi. Panel pisze do rodzica tylko na konkretne pochodzenie, nigdy na „*”.

import type { AssistantTurn } from "../api";

export interface EmbedContext {
  kind: "page" | "screen";
  title: string;
  url: string;
  text: string;
  /** Zrzut ekranu lub obraz strony jako data:image/…;base64. */
  image?: string;
}

export type ParentMessage =
  | { type: "nexus:auth"; token: string }
  | { type: "nexus:context"; context: EmbedContext | null }
  | { type: "nexus:prompt"; text: string; send: boolean };

export type PanelMessage =
  | { type: "nexus:ready" }
  | { type: "nexus:insert"; text: string }
  | { type: "nexus:copy"; text: string };

/** Limit tekstu kontekstu – wiadomość na serwerze może mieć najwyżej 100 000 znaków. */
export const CONTEXT_TEXT_LIMIT = 60_000;
const TOKEN = /^nxd_[A-Za-z0-9_-]{16,200}$/;
const IMAGE_DATA_URL = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/;

const text = (value: unknown, limit: number): string => (typeof value === "string" ? value.slice(0, limit) : "");

/** Sprawdza i normalizuje komunikat od rodzica; nieznane lub błędne komunikaty są pomijane. */
export function parseParentMessage(data: unknown): ParentMessage | null {
  if (!data || typeof data !== "object") return null;
  const message = data as Record<string, unknown>;
  switch (message.type) {
    case "nexus:auth":
      return typeof message.token === "string" && TOKEN.test(message.token)
        ? { type: "nexus:auth", token: message.token }
        : null;
    case "nexus:context": {
      const raw = message.context;
      if (raw === null) return { type: "nexus:context", context: null };
      if (!raw || typeof raw !== "object") return null;
      const context = raw as Record<string, unknown>;
      if (context.kind !== "page" && context.kind !== "screen") return null;
      const image = typeof context.image === "string" && IMAGE_DATA_URL.test(context.image) ? context.image : undefined;
      let body = text(context.text, CONTEXT_TEXT_LIMIT + 1);
      if (body.length > CONTEXT_TEXT_LIMIT) body = `${body.slice(0, CONTEXT_TEXT_LIMIT)}\n[…treść skrócona]`;
      return {
        type: "nexus:context",
        context: {
          kind: context.kind,
          // Nagłówek bloku kontekstu jest jednowierszowy.
          title: text(context.title, 300).replace(/\s+/g, " ").trim(),
          url: text(context.url, 2000).replace(/\s+/g, ""),
          text: body,
          image,
        },
      };
    }
    case "nexus:prompt": {
      const prompt = text(message.text, 20_000);
      return prompt.trim() ? { type: "nexus:prompt", text: prompt, send: message.send === true } : null;
    }
    default:
      return null;
  }
}

/** Blok kontekstu dołączany do wiadomości: „[Kontekst: <kind> „<title>” <url>]\n<text>”. */
export function formatContext(context: EmbedContext): string {
  const header = `[Kontekst: ${context.kind} „${context.title}”${context.url ? ` ${context.url}` : ""}]`;
  return context.text ? `${header}\n${context.text}` : header;
}

/** Treść wysyłanej wiadomości: blok kontekstu (gdy jest), potem pytanie użytkownika. */
export function composeMessage(userText: string, context: EmbedContext | null): string {
  if (!context) return userText;
  return userText ? `${formatContext(context)}\n\n${userText}` : formatContext(context);
}

/**
 * Podział wiadomości z blokiem kontekstu do wyświetlenia: nagłówek bloku i pytanie użytkownika
 * (ostatni akapit). Treść strony nie zajmuje wtedy całej historii rozmowy.
 */
export function splitContext(message: string): { header: string | null; question: string } {
  if (!message.startsWith("[Kontekst: ")) return { header: null, question: message };
  const lineEnd = message.indexOf("\n");
  const firstLine = lineEnd === -1 ? message : message.slice(0, lineEnd);
  if (!firstLine.endsWith("]")) return { header: null, question: message };
  const header = firstLine.slice(1, -1);
  const rest = message.slice(firstLine.length);
  const split = rest.lastIndexOf("\n\n");
  return { header, question: split === -1 ? "" : rest.slice(split + 2).trim() };
}

/** Obraz kontekstu (data URL) jako plik do przesłania. */
export function dataUrlToFile(dataUrl: string, baseName: string): File | null {
  const match = dataUrl.match(IMAGE_DATA_URL);
  if (!match) return null;
  const binary = atob(match[2].replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  const extension = match[1].split("/")[1].replace("jpeg", "jpg");
  return new File([bytes], `${baseName}.${extension}`, { type: match[1] });
}

/** Sam tekst odpowiedzi asystenta (bez przemyśleń i narzędzi) – do wstawienia lub skopiowania. */
export function assistantText(turn: AssistantTurn): string {
  return turn.items
    .map((item) => (item.kind === "text" ? item.text.trim() : ""))
    .filter(Boolean)
    .join("\n\n");
}

/** Markdown odpowiedzi jako zwykły tekst do wstawienia w pole formularza (opinie, SMS, poczta). */
export function plainText(markdown: string): string {
  return markdown
    .replace(/```[^\n]*\n([\s\S]*?)```/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.+?)\*\*|__(.+?)__/g, "$1$2")
    .replace(/(^|[^*\w])\*(?!\s)([^*\n]+?)\*(?!\w)/g, "$1$2")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, "$1 ($2)")
    .replace(/^[ \t]*[*+][ \t]+/gm, "- ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Pochodzenia z listy rozdzielonej przecinkami lub odstępami (bez ukośnika na końcu, małymi literami). */
export function parseOrigins(value: string | undefined): string[] {
  return (value ?? "")
    .split(/[\s,]+/)
    .map((origin) => origin.trim().toLowerCase().replace(/\/+$/, ""))
    .filter(Boolean);
}

/**
 * Dozwolone pochodzenia rodzica z konfiguracji budowy, np. `chrome-extension://<stały identyfikator>`.
 * Pusta lista (rozszerzenie bez stałego identyfikatora) — rodzicem może być dowolne rozszerzenie.
 */
export const PANEL_PARENT_ORIGINS: readonly string[] = parseOrigins(import.meta.env.VITE_PANEL_PARENT_ORIGINS);

const EXTENSION_SCHEMES = ["chrome-extension://", "moz-extension://", "safari-web-extension://"];

/** Czy pochodzenie może być rodzicem panelu osadzonego w ramce (nigdy strona WWW ani „null”). */
export function allowedParentOrigin(origin: string, origins: readonly string[] = PANEL_PARENT_ORIGINS): boolean {
  const value = origin.trim().toLowerCase();
  if (!value || value === "null") return false;
  if (origins.length > 0) return origins.includes(value);
  return EXTENSION_SCHEMES.some((scheme) => value.startsWith(scheme) && value.length > scheme.length);
}

/** Pochodzenie rodzica z pierwszego przyjętego komunikatu — adresat odpowiedzi panelu. */
const rememberedParent = new WeakMap<Window, string>();

/**
 * Czy komunikat pochodzi od rodzica panelu. W ramce: od okna rodzica o dozwolonym pochodzeniu
 * (pochodzenie zapamiętujemy jako adresata odpowiedzi). Jako okno główne (Nexus Desktop, aplikacja
 * Android): od skryptu aplikacji w tym samym oknie (`postMessage(…, location.origin)`) albo od
 * aplikacji natywnej (nadawca `null`).
 */
export function fromParent(
  event: MessageEvent,
  win: Window = window,
  origins: readonly string[] = PANEL_PARENT_ORIGINS,
): boolean {
  if (win.parent === win) {
    return event.source === null || (event.source === win && event.origin === win.location.origin);
  }
  if (event.source !== win.parent || !allowedParentOrigin(event.origin, origins)) return false;
  rememberedParent.set(win, event.origin);
  return true;
}

/**
 * Pochodzenia, na które panel wysyła komunikat do rodzica. Okno główne — własne pochodzenie
 * (odbiera skrypt aplikacji). W ramce: pochodzenie zapamiętane z komunikatu rodzica, a przed nim
 * (`nexus:ready`) pochodzenie rodzica z `location.ancestorOrigins`, o ile jest dozwolone. Przeglądarka
 * bez `ancestorOrigins` — pochodzenia z konfiguracji budowy (nie pasujące do rodzica przeglądarka
 * odrzuca sama). Bez żadnego z nich — pusta lista i panel nic nie wysyła.
 */
export function parentTargets(win: Window = window, origins: readonly string[] = PANEL_PARENT_ORIGINS): string[] {
  if (win.parent === win) return [win.location.origin];
  const remembered = rememberedParent.get(win);
  if (remembered) return [remembered];
  const ancestors = win.location.ancestorOrigins;
  if (ancestors && ancestors.length > 0) return allowedParentOrigin(ancestors[0], origins) ? [ancestors[0]] : [];
  return [...origins];
}

export function postToParent(
  message: PanelMessage,
  win: Window = window,
  origins: readonly string[] = PANEL_PARENT_ORIGINS,
): void {
  for (const target of parentTargets(win, origins)) win.parent.postMessage(message, target);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
