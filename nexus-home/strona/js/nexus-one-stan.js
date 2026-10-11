import { wczytajWykaz } from "./nexus-one-wykaz.js";

/** Etykieta stanu Nexus One na stronie głównej wynika z wykazu pobrań: „Dostępny”, gdy jest wydanie. */
(async () => {
  const etykieta = document.querySelector("[data-nexus-one-stan]");
  if (!etykieta) return;
  const wersje = await wczytajWykaz();
  if (!wersje.length) return;
  etykieta.textContent = "Dostępny";
  etykieta.classList.replace("stan--przygotowanie", "stan--dostepny");
})();
