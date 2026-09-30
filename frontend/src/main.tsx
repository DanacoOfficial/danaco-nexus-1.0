import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./App";
import { GranicaBledu } from "./ui/GranicaBledu";
import { przenosParametryWejscia, zapamietajWejscie } from "./lejek/wejscie";
import { setupPwa } from "./pwa";
import { DostawcaDanych, wczytajDanePoczatkowe } from "./prerender/kontekst";
import { applyTheme, storedTheme } from "./theme";
import "./styles.css";

// Źródło wejścia (plan lejka S17): adres wejścia zapamiętany w pamięci karty, zanim aplikacja
// cokolwiek przestawi, i parametry kampanii dopisywane do odsyłaczy na /wyprobuj i rejestracji.
zapamietajWejscie();
przenosParametryWejscia();
applyTheme(storedTheme());
// Panel osadzony (?widok=panel) nie rejestruje service workera – działa w ramce cudzej strony.
if (new URLSearchParams(window.location.search).get("widok") !== "panel") setupPwa();

const korzen = document.getElementById("root") as HTMLElement;
// Strona z prerenderu (`scripts/prerender.ts`) ma wypełniony `#root` i dane początkowe: przeglądarka
// przejmuje istniejący HTML (hydratacja), zamiast rysować go od nowa. Pusta powłoka – jak dotąd.
const danePoczatkowe = wczytajDanePoczatkowe();
const aplikacja = (
  <StrictMode>
    <DostawcaDanych dane={danePoczatkowe}>
      <GranicaBledu>
        <App />
      </GranicaBledu>
    </DostawcaDanych>
  </StrictMode>
);
if (danePoczatkowe && korzen.hasChildNodes()) hydrateRoot(korzen, aplikacja);
else createRoot(korzen).render(aplikacja);
