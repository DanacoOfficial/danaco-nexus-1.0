import { zadanie } from "./api.js";
import { podlaczFormularz } from "./formularz.js";

const formularz = document.getElementById("odzyskiwanie-formularz");
const pole = formularz.querySelector("input[name=email]");

podlaczFormularz(formularz, async (dane) => {
  const wynik = await zadanie("POST", "/api/konto/odzyskiwanie", { email: dane.email });
  if (!wynik.ok) return { blad: wynik.komunikat };
  return { sukces: wynik.dane.komunikat };
});
pole.focus();
