// Formularz kontaktowy: wysyła JSON do API aplikacji (POST /api/portal/kontakt, 201 przy przyjęciu).
// API wymaga nagłówka aplikacji (ochrona CSRF), więc formularz działa wyłącznie ze skryptem; bez niego
// arkusz go ukrywa (html bez klasy js), a strona podaje adres poczty. Komunikaty jak w portalu aplikacji (Kontakt.tsx).
const formularz = document.querySelector("[data-kontakt]");

const ADRES_POCZTY = /^[^\s@]+@[^\s@.]+\.[^\s@]+$/;
const MAKS_TRESC = 5000;

if (formularz) {
  const { adres, naglowek, poczta } = formularz.dataset;
  const komunikat = formularz.querySelector("[data-komunikat]");
  const przycisk = formularz.querySelector('[type="submit"]');
  const etykieta = przycisk.querySelector("span");
  const pole = (nazwa) => formularz.elements.namedItem(nazwa);
  const licznik = formularz.querySelector("[data-licznik]");
  const bladOgolny = `Nie udało się wysłać wiadomości. Spróbuj jeszcze raz albo napisz wprost na ${poczta}.`;

  formularz.noValidate = true;

  const pokaz = (tekst, rodzaj) => {
    komunikat.className = `komunikat komunikat--${rodzaj}`;
    komunikat.innerHTML = `<svg class="ik" aria-hidden="true"><use href="#i-${rodzaj === "sukces" ? "status-success" : "status-error"}"/></svg><p></p>`;
    komunikat.querySelector("p").textContent = tekst;
  };
  const wyczysc = () => {
    komunikat.className = "komunikat";
    komunikat.replaceChildren();
    formularz.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
  };

  /** Pierwszy brak w formularzu: [pole, komunikat] albo null, gdy komplet. */
  function sprawdz() {
    if (pole("name").value.trim().length < 2) return ["name", "Wpisz imię i nazwisko — co najmniej dwa znaki. Tak wiemy, do kogo piszemy."];
    if (!ADRES_POCZTY.test(pole("email").value.trim())) return ["email", "Popraw adres e-mail — potrzebujemy postaci nazwa@domena.pl, bo na ten adres idzie odpowiedź."];
    const tresc = pole("message").value.trim();
    if (tresc.length < 10) return ["message", "Opisz sprawę w co najmniej 10 znakach — napisz, co masz do zrobienia i w jakich plikach."];
    if (tresc.length > MAKS_TRESC) return ["message", `Wiadomość może mieć najwyżej ${MAKS_TRESC} znaków.`];
    return null;
  }

  const odswiezLicznik = () => { if (licznik) licznik.textContent = `${pole("message").value.length} / ${MAKS_TRESC}`; };
  pole("message").addEventListener("input", odswiezLicznik);
  odswiezLicznik();

  async function tekstBledu(odpowiedz) {
    try {
      const dane = await odpowiedz.json();
      if (typeof dane.detail === "string") return dane.detail;
      if (Array.isArray(dane.detail) && dane.detail[0]?.msg) return "Sprawdź pola formularza: " + dane.detail[0].msg;
    } catch { /* odpowiedź bez JSON */ }
    return "";
  }

  formularz.addEventListener("submit", async (zdarzenie) => {
    zdarzenie.preventDefault();
    wyczysc();
    const brak = sprawdz();
    if (brak) {
      const [nazwa, tekst] = brak;
      pole(nazwa).setAttribute("aria-invalid", "true");
      pokaz(tekst, "blad");
      pole(nazwa).focus();
      return;
    }
    przycisk.disabled = true;
    przycisk.setAttribute("aria-busy", "true");
    etykieta.textContent = "Wysyłanie…";
    try {
      const odpowiedz = await fetch(adres, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json", [naglowek]: "1" },
        body: JSON.stringify({
          name: pole("name").value.trim(),
          email: pole("email").value.trim(),
          subject: pole("subject").value.trim(),
          message: pole("message").value.trim(),
        }),
      });
      if (odpowiedz.status === 201 || odpowiedz.ok) {
        formularz.reset();
        odswiezLicznik();
        pokaz("Wiadomość przyjęta. Odpowiedź pójdzie na podany adres w dni robocze.", "sukces");
      } else if (odpowiedz.status === 422 || odpowiedz.status === 429) {
        pokaz((await tekstBledu(odpowiedz)) || bladOgolny, "blad");
      } else {
        pokaz(bladOgolny, "blad");
      }
    } catch {
      pokaz(bladOgolny, "blad");
    } finally {
      przycisk.disabled = false;
      przycisk.removeAttribute("aria-busy");
      etykieta.textContent = "Wyślij wiadomość";
      komunikat.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  });
}
