import { zadanie } from "./api.js";
import { podlaczFormularz } from "./formularz.js";

const formularz = document.getElementById("kontakt-formularz");

const kontakt = podlaczFormularz(formularz, async (dane) => {
  const wynik = await zadanie("POST", "/api/konto/kontakt", {
    imie: dane.imie,
    email: dane.email,
    temat: dane.temat,
    tresc: dane.tresc,
  });
  if (!wynik.ok) return { blad: wynik.komunikat };
  kontakt.wyczysc();
  return { sukces: wynik.dane.komunikat };
});
