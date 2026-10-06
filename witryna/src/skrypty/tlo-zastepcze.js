// Tło zastępcze hero (prototyp landing/strona/js/tlo-zastepcze.js, bez zmian): zorza z trzech plam światła, ziarno i wygaszenie ku dołowi.
// Ten sam interfejs co moduł zespołu „Tła i ekran ładowania”: mount(element, opcje) → { pause, resume, destroy }.

const STYL = `
.tz { position: absolute; inset: 0; overflow: hidden; }
.tz__plama { position: absolute; border-radius: 50%; opacity: var(--zorza-krycie, 1); }
.tz__plama--1 { width: 62vw; height: 62vw; left: -14vw; top: -18vw; background: radial-gradient(closest-side, color-mix(in oklab, var(--color-brand-apricot) 26%, transparent), transparent); animation: tz-dryf-1 26s var(--easing-standard) infinite alternate; }
.tz__plama--2 { width: 70vw; height: 70vw; left: 18vw; top: -34vw; background: radial-gradient(closest-side, color-mix(in oklab, var(--color-brand-iris) 30%, transparent), transparent); animation: tz-dryf-2 32s var(--easing-standard) infinite alternate; }
.tz__plama--3 { width: 60vw; height: 60vw; right: -18vw; top: -8vw; background: radial-gradient(closest-side, color-mix(in oklab, var(--color-brand-sky) 20%, transparent), transparent); animation: tz-dryf-3 28s var(--easing-standard) infinite alternate; }
.tz__ziarno { position: absolute; inset: 0; opacity: .07; mix-blend-mode: overlay; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E"); }
.tz__horyzont { position: absolute; inset: auto 0 0; height: 45%; background: linear-gradient(to top, var(--app), transparent); }
.tz--stoi .tz__plama { animation-play-state: paused; }
@keyframes tz-dryf-1 { to { transform: translate(8vw, 6vw) scale(1.12); } }
@keyframes tz-dryf-2 { to { transform: translate(-10vw, 8vw) scale(.92); } }
@keyframes tz-dryf-3 { to { transform: translate(-6vw, -4vw) scale(1.1); } }
@media (prefers-reduced-motion: reduce) { .tz__plama { animation: none; } }
`;

export function mount(element, opcje = {}) {
  if (!document.getElementById('tz-styl')) {
    const s = document.createElement('style');
    s.id = 'tz-styl';
    s.textContent = STYL;
    document.head.append(s);
  }
  const tz = document.createElement('div');
  tz.className = 'tz tz--' + (opcje.wariant || 'hero');
  tz.innerHTML = '<span class="tz__plama tz__plama--1"></span><span class="tz__plama tz__plama--2"></span><span class="tz__plama tz__plama--3"></span><span class="tz__ziarno"></span><span class="tz__horyzont"></span>';
  element.append(tz);
  const obserwator = new IntersectionObserver(([w]) => tz.classList.toggle('tz--stoi', !w.isIntersecting));
  obserwator.observe(element);
  return {
    pause: () => tz.classList.add('tz--stoi'),
    resume: () => tz.classList.remove('tz--stoi'),
    destroy: () => { obserwator.disconnect(); tz.remove(); },
  };
}
