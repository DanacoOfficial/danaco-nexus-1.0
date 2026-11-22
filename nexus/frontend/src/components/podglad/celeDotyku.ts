// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
// Cel dotykowy przycisków paska narzędzi podglądu: co najmniej 44 × 44 px na ekranie dotykowym (WCAG 2.5.5, 2.5.8).

/** Dopisywany do klas przycisku; przy myszy rozmiar zostaje bez zmian. */
export const CEL_DOTYKU = "pointer-coarse:min-h-11 pointer-coarse:min-w-11";

/** Lista wyboru w pasku narzędzi: przycisk otwierający ma 44 px wysokości na dotyku. */
export const CEL_DOTYKU_LISTY = "pointer-coarse:[&_[role=combobox]]:min-h-11";
