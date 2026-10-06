// Strona produktu Nexus: sekcja przypięta, pasek zdań, mikroanimacje kart, liczniki, zakładki
// instalacji i scena w oknie aplikacji. Z prototypu landing/strona/js/strona.js; usunięta obsługa
// instalacji PWA (okno aplikacji instaluje się z aplikacji, nie z witryny).
import { kadry, przewijanieCss, ruchOgraniczony, teraz } from "./wspolne.js";

/* ── sekcja przypięta: postęp --p liczony skryptem, gdy CSS go nie liczy; etap dla czytników ── */
function przypiecie() {
  const sekcja = document.querySelector("[data-przypiecie]");
  if (!sekcja) return;
  const scena = sekcja.querySelector(".przypiecie__scena");
  const etapy = [...sekcja.querySelectorAll(".etap")];
  let ostatni = -1;
  const licz = () => {
    const r = sekcja.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
    if (!przewijanieCss && !ruchOgraniczony) scena.style.setProperty("--p", p.toFixed(4));
    const etap = Math.min(3, Math.floor(p * 4));
    if (etap !== ostatni) {
      ostatni = etap;
      etapy.forEach((e, i) => e.toggleAttribute("aria-current", i === etap));
    }
  };
  addEventListener("scroll", () => requestAnimationFrame(licz), { passive: true });
  requestAnimationFrame(licz);
}

/* ── pasek „co potrafi”: podwojenie torów dla ciągłej pętli ── */
function pasek() {
  document.querySelectorAll(".pasek__tor").forEach((tor) => {
    [...tor.children].forEach((li) => { const k = li.cloneNode(true); k.setAttribute("aria-hidden", "true"); tor.append(k); });
  });
  const tory = document.querySelector("[data-pasek]");
  if (tory) new IntersectionObserver(([w]) => tory.classList.toggle("wstrzymany", !w.isIntersecting)).observe(tory);
}

/* ── karty funkcji: mikroanimacje tylko w polu widzenia ── */
function karty() {
  const obs = new IntersectionObserver((wpisy) => wpisy.forEach((w) => w.target.classList.toggle("gra", w.isIntersecting)), { threshold: 0.25 });
  document.querySelectorAll("[data-gra]").forEach((k) => obs.observe(k));
}

/* ── liczniki w sekcji zaufania ── */
function liczniki() {
  const els = document.querySelectorAll(".licznik");
  if (ruchOgraniczony || kadry) return;
  const obs = new IntersectionObserver((wpisy) => wpisy.forEach((w) => {
    if (!w.isIntersecting) return;
    obs.unobserve(w.target);
    const cel = Number(w.target.dataset.do), start = teraz(), czas = 1400;
    const krok = () => {
      const t = Math.min(1, (teraz() - start) / czas);
      const e = 1 - Math.pow(1 - t, 4);
      w.target.textContent = String(Math.round(cel * e));
      if (t < 1) requestAnimationFrame(krok);
    };
    w.target.textContent = "0";
    requestAnimationFrame(krok);
  }), { threshold: 0.6 });
  els.forEach((el) => obs.observe(el));
}

/* ── zakładki instalacji ── */
function zakladki() {
  const lista = document.querySelector(".zakladki");
  if (!lista) return;
  const tabs = [...lista.querySelectorAll("[role=tab]")];
  const wybierz = (t) => {
    tabs.forEach((x) => {
      const sel = x === t;
      x.setAttribute("aria-selected", String(sel));
      x.tabIndex = sel ? 0 : -1;
      document.getElementById(x.getAttribute("aria-controls")).hidden = !sel;
    });
  };
  lista.addEventListener("click", (e) => { const t = e.target.closest("[role=tab]"); if (t) wybierz(t); });
  lista.addEventListener("keydown", (e) => {
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    const n = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i - 1 + tabs.length) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
    if (n >= 0) { e.preventDefault(); wybierz(tabs[n]); tabs[n].focus(); }
  });
  const ua = navigator.userAgent;
  const start = /iPhone|iPad|iPod/.test(ua) ? "z-ios" : /Android/.test(ua) ? "z-and" : "z-win";
  wybierz(document.getElementById(start));
}

/* ══════════ SCENA HERO: rozmowa → praca agenta → wynik ══════════ */
const ik = (n) => `<svg class="ik" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const AWATAR = '<img class="wiad__awatar" src="/marka/logo/monogram.svg" alt="" width="28" height="28">';

function plik(nazwa, opis) {
  return `<span class="plik__ikona">${ik("file-pdf")}</span><span><b>${nazwa}</b><small>${opis}</small></span><span class="plik__akcja">${ik("download")}Pobierz</span>`;
}

const SCENY = [
  {
    id: "kartka", tytul: "Kartka na 80. urodziny babci",
    zalacznik: { img: "/zasoby/babcia-stara-400.webp", nazwa: "babcia-1974.jpg", opis: "JPG · 1,2 MB" },
    tekst: "Babcia kończy w niedzielę 80 lat. Odśwież to zdjęcie i zrób z niego kartkę do wydruku. Życzenia ciepłe, ale bez wierszyka.",
    kroki: [["Analiza zdjęcia", "inspect_files", "0,9 s"], ["Korekta zdjęcia", "enhance_photo", "1,6 s"], ["Powiększenie AI 4×", "upscale_image", "1,8 s"], ["Kartka do druku", "imagemagick", "0,8 s"]],
    czas: "5,1 s",
    odpowiedz: "Gotowe. Babcia odzyskała kolory ogrodu, a zdjęcie jest cztery razy większe, więc wyjdzie ostro nawet na dużym wydruku. Życzenia są ciepłe i — zgodnie z prośbą — bez rymów.",
    wynik: () => `<div class="wynik-rzad"><div class="porownanie porownanie--male odslona"><img src="/zasoby/babcia-ostra-400.webp" alt="" width="400" height="400"><span class="porownanie__przed"><img src="/zasoby/babcia-stara-400.webp" alt="" width="400" height="400"></span><span class="porownanie__dzielnik"></span><em class="etykieta-foto etykieta-foto--l">Przed</em><em class="etykieta-foto etykieta-foto--p">Po</em></div><div class="plik">${plik("kartka-babcia-80.pdf", "PDF A5 · 2 strony · 3,4 MB")}</div></div>`,
  },
  {
    id: "faktura", tytul: "Faktura za sierpień",
    zalacznik: { img: "/zasoby/skan-przed.webp", nazwa: "faktura-sierpien.jpg", opis: "JPG · 2,8 MB" },
    tekst: "Popraw ten skan i napisz, ile i do kiedy mam zapłacić.",
    kroki: [["Analiza pliku", "inspect_files", "0,7 s"], ["Poprawa skanu", "enhance_document_scan", "2,4 s"], ["OCR i przeszukiwalny PDF", "ocr_documents", "3,1 s"]],
    czas: "6,2 s",
    odpowiedz: "Faktura FV/2026/08/117 ma cztery pozycje. Skan jest wyprostowany i czytelny, a PDF da się przeszukiwać.",
    wynik: () => `<div class="dane-faktury"><span>Do zapłaty<b>3 038,10 zł</b></span><span>Termin<b>12.09.2026</b></span></div><div class="plik">${plik("FV_2026_08_117_OCR.pdf", "PDF · 1 strona · 412 KB")}</div>`,
  },
  {
    id: "plan", tytul: "Sobota w Kazimierzu",
    tekst: "Zaplanuj sobotę w Kazimierzu Dolnym. Dwoje dzieci, jeden pies, zero kolejek.",
    kroki: [["Plan dnia", "rozumowanie", "3,2 s"], ["Zapis planu w PDF", "write_document", "1,1 s"]],
    czas: "4,3 s",
    odpowiedz: "Plan gotowy: cztery punkty, krótkie przejścia i obiad nad Wisłą. Godziny otwarcia warto sprawdzić przed wyjazdem.",
    wynik: () => `<div class="plan-wynik"><h4>Sobota w Kazimierzu</h4><ol>${[["10:00", "Rynek i kościół farny"], ["12:30", "Wąwóz Korzeniowy Dół"], ["14:00", "Obiad nad Wisłą"], ["16:00", "Góra Trzech Krzyży"]].map(([t, n], i) => `<li class="wchodzi" style="animation-delay:${i * 80}ms"><time>${t}</time>${n}</li>`).join("")}</ol></div><div class="plik">${plik("sobota-kazimierz.pdf", "PDF · 1 strona · 96 KB")}</div>`,
  },
];

function scena() {
  const okno = document.querySelector("[data-scena]");
  if (!okno) return;
  const watek = okno.querySelector("[data-watek]");
  const pole = okno.querySelector("[data-kompozytor]");
  const wyslij = okno.querySelector("[data-wyslij]");
  const tytul = okno.querySelector("[data-tytul-rozmowy]");
  const lista = okno.querySelectorAll("[data-lista-rozmow] li");
  const pauza = document.querySelector("[data-pauza-sceny]");
  if (ruchOgraniczony || kadry) { pauza.hidden = true; return; }

  let akcje = [], ciagle = [], poczatek = 0, nrSceny = 0, zatrzymana = false, widoczna = true, zamrozone = 0;

  const dodaj = (klasa, tresc) => {
    const el = document.createElement("div");
    el.className = klasa + " wchodzi";
    el.innerHTML = tresc;
    watek.append(el);
    return el;
  };

  function zaplanuj(s) {
    akcje = []; ciagle = [];
    const a = (t, f) => akcje.push({ t: t * 1000, f });
    const c = (t, d, f) => ciagle.push({ t: t * 1000, d: d * 1000, f });
    let agent, kroki, czasEl;

    a(0, () => {
      [...watek.children].forEach((el) => { el.classList.remove("wchodzi"); el.classList.add("wychodzi"); });
      lista.forEach((li) => li.classList.toggle("aktywna", li.dataset.r === s.id));
    });
    a(0.22, () => { watek.replaceChildren(); tytul.textContent = s.tytul; pole.textContent = ""; pole.classList.add("pisze"); });
    const pisanie = s.tekst.length > 60 ? 1.6 : 1.1;
    c(0.35, pisanie, (u) => { pole.textContent = s.tekst.slice(0, Math.round(s.tekst.length * u)); wyslij.classList.toggle("aktywny", u > 0); });
    const tw = 0.35 + pisanie + 0.2;
    a(tw, () => wyslij.classList.add("wcisniety"));
    a(tw + 0.12, () => {
      wyslij.classList.remove("wcisniety", "aktywny"); pole.classList.remove("pisze"); pole.textContent = "Napisz do Nexusa…";
      const zal = s.zalacznik ? `<div class="zalacznik"><img src="${s.zalacznik.img}" alt="" width="40" height="40"><span><b>${s.zalacznik.nazwa}</b><small>${s.zalacznik.opis}</small></span></div>` : "";
      dodaj("wiad wiad--ja", `${zal}<p>${s.tekst}</p>`);
    });
    const ta = tw + 0.7;
    a(ta, () => {
      const w = dodaj("wiad wiad--nexus", `${AWATAR}<div class="wiad__tresc"><div class="agent agent--pracuje"><div class="agent__naglowek"><span class="agent__znak agent__znak--praca"></span><b data-a-tytul>Pracuję nad zadaniem</b><span class="agent__czas" data-a-czas>0,0 s</span></div><div class="agent__kroki">${s.kroki.map(([n, k, cz]) => `<div class="krok"><span class="krok__stan">${ik("check")}</span><span>${n}</span><code>${k}</code><span class="krok__czas">${cz}</span></div>`).join("")}</div></div></div>`);
      agent = w.querySelector(".agent"); kroki = [...w.querySelectorAll(".krok")]; czasEl = w.querySelector("[data-a-czas]");
    });
    const krokT = s.kroki.length > 3 ? 1.1 : 1.35;
    s.kroki.forEach((_, i) => {
      a(ta + 0.35 + i * krokT, () => kroki[i].classList.add("krok--praca"));
      a(ta + 0.35 + (i + 1) * krokT, () => { kroki[i].classList.remove("krok--praca"); kroki[i].classList.add("krok--gotowy"); });
    });
    const koniec = ta + 0.35 + s.kroki.length * krokT;
    c(ta, koniec - ta, (u) => { if (czasEl) czasEl.textContent = (parseFloat(s.czas.replace(",", ".")) * u).toFixed(1).replace(".", ",") + " s"; });
    a(koniec + 0.1, () => {
      agent.classList.remove("agent--pracuje"); agent.classList.add("agent--gotowy");
      const zn = agent.querySelector(".agent__znak"); zn.className = "agent__znak agent__znak--ok"; zn.innerHTML = ik("check");
      agent.querySelector("[data-a-tytul]").textContent = `Zakończono · ${s.kroki.length} ${s.kroki.length > 4 ? "kroków" : "kroki"}`;
      czasEl.textContent = s.czas;
    });
    a(koniec + 0.7, () => { const k = agent.querySelector(".agent__kroki"); k.classList.add("wychodzi"); });
    a(koniec + 0.9, () => { agent.querySelector(".agent__kroki").remove(); });
    a(koniec + 1.0, () => { const p = document.createElement("p"); p.className = "wchodzi"; p.textContent = s.odpowiedz; agent.parentElement.append(p); });
    a(koniec + 1.45, () => { const d = document.createElement("div"); d.className = "wchodzi"; d.style.display = "grid"; d.style.gap = "var(--space-3)"; d.innerHTML = s.wynik(); agent.parentElement.append(d); });
    a(koniec + 5.6, () => { nastepna(); });
  }

  function nastepna() {
    nrSceny = (nrSceny + 1) % SCENY.length;
    poczatek = teraz();
    zaplanuj(SCENY[nrSceny]);
  }

  function tik() {
    if (!zatrzymana && widoczna) {
      const t = teraz() - poczatek;
      while (akcje.length && akcje[0].t <= t) akcje.shift().f();
      ciagle.forEach((c) => { if (t >= c.t) c.f(Math.min(1, (t - c.t) / c.d)); });
      ciagle = ciagle.filter((c) => t < c.t + c.d);
    }
    requestAnimationFrame(tik);
  }

  const ustawPauze = (z) => {
    if (z === zatrzymana) return;
    zatrzymana = z;
    if (z) zamrozone = teraz() - poczatek; else poczatek = teraz() - zamrozone;
    okno.querySelectorAll(".agent, .krok, .agent__znak").forEach((el) => { el.style.animationPlayState = z ? "paused" : ""; });
    pauza.setAttribute("aria-pressed", String(z));
    pauza.querySelector("span").textContent = z ? "Wznów pokaz" : "Wstrzymaj pokaz";
    pauza.querySelector("use").setAttribute("href", z ? "#i-chevron-right" : "#i-pause");
  };
  pauza.addEventListener("click", () => ustawPauze(!zatrzymana));
  new IntersectionObserver(([w]) => {
    if (w.isIntersecting === widoczna) return;
    widoczna = w.isIntersecting;
    if (!widoczna) zamrozone = teraz() - poczatek; else poczatek = teraz() - zamrozone;
  }).observe(okno);

  // Pierwsza scena startuje po wejściu treści hero; do tego czasu widać statyczny stan końcowy.
  nrSceny = -1;
  const startuj = () => { nastepna(); requestAnimationFrame(tik); };
  if ("nagranie" in document.documentElement.dataset) window.__startSceny = startuj; else setTimeout(startuj, 1600);
}

przypiecie();
pasek();
karty();
liczniki();
zakladki();
scena();
