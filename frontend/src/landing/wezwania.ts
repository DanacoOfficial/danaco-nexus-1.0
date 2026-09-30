// Wezwania do działania na kartach planów: strona produktu i cennik portalu mówią to samo (karta 6.8).
// Przycisk opisuje skutek: plan z okresem próbnym otwiera próbę, pozostałe – wybór planu.

/** „Zacznij 7 dni próbnych” dla planu z okresem próbnym, „Wybierz plan Pro” dla pozostałych. */
export function wezwanieDoPlanu(nazwaPlanu: string, dniProbne: number): string {
  if (dniProbne > 1) return `Zacznij ${dniProbne} dni próbnych`;
  if (dniProbne === 1) return "Zacznij dzień próbny";
  return `Wybierz plan ${nazwaPlanu}`;
}
