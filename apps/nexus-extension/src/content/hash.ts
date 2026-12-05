// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
// Skrót klawiszowy panelu obsługiwany na stronie (działa także bez chrome.commands).

/** Alt+N lub Ctrl+Shift+Spacja. AltGr (Ctrl+Alt) nie wywołuje panelu – to polskie znaki. */
export function jestSkrotemPanelu(e: Pick<KeyboardEvent, "altKey" | "ctrlKey" | "shiftKey" | "metaKey" | "code">): boolean {
  if (e.metaKey) return false;
  const altN = e.altKey && !e.ctrlKey && !e.shiftKey && e.code === "KeyN";
  const ctrlSpacja = e.ctrlKey && e.shiftKey && !e.altKey && e.code === "Space";
  return altN || ctrlSpacja;
}
