// Stan wspólny skryptów witryny (z prototypu landing/strona/js/strona.js).
export const html = document.documentElement;
export const ruchOgraniczony = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const przewijanieCss = CSS.supports("animation-timeline: view()");
export const nagranie = "nagranie" in html.dataset;
export const kadry = "kadry" in html.dataset;

// Zegar sceny: w trybie nagrania czas ustawia skrypt nagrywający (window.__czasNagrania).
export const teraz = () => (typeof window.__czasNagrania === "number" ? window.__czasNagrania : performance.now());
