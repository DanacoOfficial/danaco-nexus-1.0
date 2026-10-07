const NAGLOWEK_ZADANIA = { "X-Nexus-Request": "1" };

export const BLAD_SIECI = "Nie udało się połączyć z serwerem. Sprawdź połączenie i spróbuj ponownie.";
export const BLAD_OGOLNY = "Coś poszło nie tak po naszej stronie. Spróbuj ponownie za chwilę.";
export const BLAD_DANYCH = "Sprawdź wpisane dane i spróbuj ponownie.";

// Zaplecze zwraca po polsku komunikaty o błędach użytkownika (4xx jako tekst);
// reszta (błędy walidacji w postaci listy, awarie) dostaje komunikat ogólny.
const komunikatBledu = (status, dane) => {
  if (status < 500 && dane && typeof dane.detail === "string") return dane.detail;
  if (status === 422) return BLAD_DANYCH;
  return BLAD_OGOLNY;
};

export async function zadanie(metoda, sciezka, cialo) {
  const naglowki = { ...NAGLOWEK_ZADANIA };
  if (cialo !== undefined) naglowki["Content-Type"] = "application/json";
  const opcje = { method: metoda, headers: naglowki, credentials: "same-origin" };
  if (cialo !== undefined) opcje.body = JSON.stringify(cialo);
  let odpowiedz;
  try {
    odpowiedz = await fetch(sciezka, opcje);
  } catch {
    return { ok: false, status: 0, dane: null, komunikat: BLAD_SIECI };
  }
  let dane = null;
  try {
    dane = await odpowiedz.json();
  } catch {
    dane = null;
  }
  return {
    ok: odpowiedz.ok,
    status: odpowiedz.status,
    dane,
    komunikat: odpowiedz.ok ? "" : komunikatBledu(odpowiedz.status, dane),
  };
}

export const parametrNext = () => new URLSearchParams(window.location.search).get("next") || "";

// Adres powrotu zatwierdza zaplecze; tu tylko ostatnia zapora przed przekierowaniem poza witrynę.
export function przejdz(dalej, domyslny = "/konto") {
  const bezZnakowSterujacych = (tekst) => [...tekst].every((znak) => znak.charCodeAt(0) > 0x1f && znak !== "\x7f");
  const poprawny = typeof dalej === "string" && /^\/(?![/\\])[^\\]*$/.test(dalej) && bezZnakowSterujacych(dalej);
  window.location.assign(poprawny ? dalej : domyslny);
}

export const adresZNext = (sciezka, next) =>
  next ? `${sciezka}?next=${encodeURIComponent(next)}` : sciezka;
