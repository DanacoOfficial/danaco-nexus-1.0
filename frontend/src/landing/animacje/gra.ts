// Wspólny przełącznik animacji sekcji: ruch biegnie tylko w kadrze i bez ograniczonego ruchu.
// Prerender i pierwszy render hydratacji rysują kadr końcowy (`data-gra="false"`).

import { useOgraniczonyRuch, useWidocznosc } from "../../ruch";

export function useGra<T extends Element>(margines = "0px") {
  const [wezel, widoczny, zmierzone] = useWidocznosc<T>({ margines, ciagla: true });
  const ograniczony = useOgraniczonyRuch();
  return { wezel, gra: widoczny && zmierzone && !ograniczony, blisko: widoczny && zmierzone, ograniczony };
}

/** Postęp przewinięcia elementu przez okno (0 – wchodzi od dołu, 1 – wychodzi górą) w zmiennej `--p`. */
export function przewiniecie(cel: HTMLElement): () => void {
  let klatka = 0;
  const licz = () => {
    klatka = 0;
    const r = cel.getBoundingClientRect();
    const wys = window.innerHeight || 1;
    const p = Math.min(1, Math.max(0, (wys - r.top) / (wys + r.height)));
    cel.style.setProperty("--p", p.toFixed(3));
  };
  const zaplanuj = () => {
    if (!klatka) klatka = requestAnimationFrame(licz);
  };
  licz();
  window.addEventListener("scroll", zaplanuj, { passive: true });
  window.addEventListener("resize", zaplanuj);
  return () => {
    cancelAnimationFrame(klatka);
    window.removeEventListener("scroll", zaplanuj);
    window.removeEventListener("resize", zaplanuj);
  };
}
