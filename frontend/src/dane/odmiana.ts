/**
 * Liczebnik z rzeczownikiem w polskiej odmianie: 1 narzędzie, 2–4 narzędzia (także 22–24, 82…),
 * 5–21 i pozostałe narzędzi. Liczba narzędzi rośnie z rejestrem, więc tekst nie może mieć formy na sztywno
 * („82 narzędzi” zatrzymał bramkę wydań w LanguageTool).
 */
export function odmiana(liczba: number, jeden: string, kilka: string, wiele: string): string {
  if (liczba === 1) return jeden;
  const jednosci = liczba % 10;
  const setki = liczba % 100;
  return jednosci >= 2 && jednosci <= 4 && (setki < 12 || setki > 14) ? kilka : wiele;
}

/** „82 narzędzia”, „85 narzędzi”. */
export function liczbaNarzedzi(liczba: number): string {
  return `${liczba} ${odmiana(liczba, "narzędzie", "narzędzia", "narzędzi")}`;
}

/** „ponad 1100 programów” — liczba programów serwera jest zaokrąglona w dół do setek (`dane/narzedzia.ts`). */
export function ponadProgramow(liczba: number): string {
  return `ponad ${liczba} ${odmiana(liczba, "program", "programy", "programów")}`;
}
