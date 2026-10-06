// Zachowanie wspólne wszystkich stron witryny: nawigacja, wejścia sekcji, tła, motyw.
// Przeniesione z prototypu strony produktu (landing/strona/js/strona.js); bez bibliotek.
import { html, kadry, nagranie, przewijanieCss } from "./wspolne.js";

/* ── tła zespołu „Tła i ekran ładowania” (public/tla/, API window.DanacoTla[nazwa].mount) ── */
const TLA = {
  hero: ["aurora", { maska: "dol", przewijanie: true, intensywnosc: 0.45, wstega: 0.5 }],
  konstelacja: ["konstelacja", {}],
  swit: ["swit", { barwa: "cieply" }],
  noc: ["noc", {}],
  luk: ["luk", { przewijanie: true, intensywnosc: 0.4 }],
};
const wczytane = {};
function wczytajTlo(nazwa) {
  if (!wczytane[nazwa]) {
    wczytane[nazwa] = new Promise((ok, blad) => {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = `/tla/${nazwa}/${nazwa}.css`;
      document.head.append(css);
      const js = document.createElement("script");
      js.src = `/tla/${nazwa}/${nazwa}.js`;
      js.onload = () => (window.DanacoTla && window.DanacoTla[nazwa] ? ok(window.DanacoTla[nazwa]) : blad());
      js.onerror = blad;
      document.head.append(js);
    });
  }
  return wczytane[nazwa];
}
const tloZastepcze = (el) => import("./tlo-zastepcze.js").then((m) => m.mount(el, { wariant: "hero" }));
function zamontujTlo(el) {
  const wpis = TLA[el.dataset.tlo];
  if (!wpis) return null;
  const [nazwa, opcje] = wpis;
  const pelne = Object.assign({}, opcje, nagranie ? { adaptacja: false } : {});
  return wczytajTlo(nazwa)
    .then((m) => { el.dataset.tloAktywne = nazwa; return m.mount(el, pelne); })
    .catch(() => (el.dataset.tlo === "hero" ? tloZastepcze(el) : null));
}
function zamontujTla() {
  html.classList.add("dn-js");
  const obs = new IntersectionObserver((wpisy) => wpisy.forEach((w) => {
    if (!w.isIntersecting) return;
    obs.unobserve(w.target);
    zamontujTlo(w.target);
  }), { rootMargin: "100% 0px" });
  const hero = document.querySelector('[data-tlo="hero"]');
  // WebGL tylko na mocniejszych urządzeniach z dużym ekranem; telefon i tablet dostają tło w CSS (budżet TBT i baterii).
  const pelneTla = html.classList.contains("dark") && matchMedia("(min-width: 1024px) and (pointer: fine)").matches && !(navigator.connection && navigator.connection.saveData);
  if (!pelneTla) {
    if (hero) tloZastepcze(hero);
    document.querySelectorAll('[data-tlo="swit"]').forEach((el) => obs.observe(el));
    return;
  }
  if (hero) {
    // Tło hero startuje po wczytaniu strony, żeby nie opóźniać pierwszego malowania nagłówka (LCP).
    const poWczytaniu = () => setTimeout(() => (window.requestIdleCallback || setTimeout)(() => zamontujTlo(hero), { timeout: 800 }), nagranie ? 0 : 1200);
    if (document.readyState === "complete" || nagranie) poWczytaniu(); else addEventListener("load", poWczytaniu, { once: true });
  }
  document.querySelectorAll('[data-tlo]:not([data-tlo="hero"])').forEach((el) => obs.observe(el));
}

/* ── nawigacja ── */
function nawigacja() {
  const pasek = document.querySelector("[data-nawigacja]");
  if (!pasek) return;
  if (!przewijanieCss) {
    const ustaw = () => pasek.classList.toggle("szklo", scrollY > 24);
    addEventListener("scroll", ustaw, { passive: true });
    ustaw();
  }
  const przycisk = pasek.querySelector("[data-menu]");
  const menu = document.getElementById("menu-telefon");
  const zamknij = () => { menu.hidden = true; przycisk.setAttribute("aria-expanded", "false"); };
  przycisk.addEventListener("click", () => {
    const otwarte = przycisk.getAttribute("aria-expanded") === "true";
    przycisk.setAttribute("aria-expanded", String(!otwarte));
    menu.hidden = otwarte;
  });
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) zamknij(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) { zamknij(); przycisk.focus(); } });
  matchMedia("(min-width: 768px)").addEventListener("change", (e) => { if (e.matches) zamknij(); });

  // Podświetlenie sekcji tylko dla odsyłaczy w obrębie strony (#kotwica).
  const odsylacze = [...document.querySelectorAll('.nawigacja__odsylacze a[href^="#"]')];
  const sekcje = odsylacze.map((a) => document.getElementById(a.getAttribute("href").slice(1))).filter(Boolean);
  if (!sekcje.length) return;
  const obs = new IntersectionObserver((wpisy) => {
    wpisy.forEach((w) => {
      if (!w.isIntersecting) return;
      odsylacze.forEach((a) => a.setAttribute("aria-current", String(a.getAttribute("href") === "#" + w.target.id)));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  sekcje.forEach((s) => obs.observe(s));
}

/* ── wejścia sekcji: zapas dla przeglądarek bez animation-timeline ── */
function odslony() {
  if (przewijanieCss || kadry) return;
  const obs = new IntersectionObserver((wpisy) => {
    wpisy.forEach((w) => { if (w.isIntersecting) { w.target.classList.add("widoczne"); obs.unobserve(w.target); } });
  }, { rootMargin: "0px 0px -12% 0px" });
  document.querySelectorAll(".odslon").forEach((el) => obs.observe(el));
}

/* ── motyw: ten sam klucz i wartości co aplikacja (nexus-theme: dark, light, system) ── */
function motyw() {
  const KLUCZ = "nexus-theme";
  const przyciski = document.querySelectorAll("[data-motyw]");
  const logo = document.querySelectorAll("[data-logo]");
  const jasnySystem = matchMedia("(prefers-color-scheme: light)");
  let wybor = "dark";
  try { const m = localStorage.getItem(KLUCZ); if (m === "light" || m === "system") wybor = m; } catch { /* brak pamięci */ }
  if (location.search.includes("jasny")) wybor = "light";
  const zastosuj = () => {
    const ciemny = wybor === "dark" || (wybor === "system" && !jasnySystem.matches);
    html.classList.toggle("dark", ciemny);
    przyciski.forEach((p) => p.setAttribute("aria-pressed", String(p.dataset.motyw === wybor)));
    logo.forEach((l) => { l.src = l.src.replace(/on-(dark|light)/, ciemny ? "on-dark" : "on-light"); });
    // Tła WebGL są projektowane dla motywu ciemnego; w jasnym hero dostaje tło zastępcze w CSS.
    const hero = document.querySelector('[data-tlo="hero"]');
    if (!ciemny && hero && !hero.querySelector(".tz")) tloZastepcze(hero);
  };
  przyciski.forEach((p) => p.addEventListener("click", () => {
    wybor = p.dataset.motyw;
    try { localStorage.setItem(KLUCZ, wybor); } catch { /* wybór obowiązuje do zamknięcia karty */ }
    zastosuj();
  }));
  jasnySystem.addEventListener("change", () => { if (wybor === "system") zastosuj(); });
  zastosuj();
}

addEventListener("dn:ladowanie-przejscie", (e) => {
  html.classList.add("wejscie-hero");
  if (!e.detail || !e.detail.pominiete) html.classList.add("brama-z-ladowania");
}, { once: true });

zamontujTla();
nawigacja();
odslony();
motyw();
