// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./App";
import { GranicaBledu } from "./ui/GranicaBledu";
import { przenosParametryWejscia, zapamietajWejscie } from "./lejek/wejscie";
import { jestOknemAplikacji, setupPwa } from "./pwa";
import { parseRoute } from "./shell/route";
import { DostawcaDanych, wczytajDanePoczatkowe } from "./prerender/kontekst";
import { applyTheme, storedTheme } from "./theme";
import "./styles.css";

// Źródło wejścia: adres wejścia zapamiętany w pamięci karty, zanim aplikacja
// cokolwiek przestawi, i parametry kampanii dopisywane do odsyłaczy zakładania konta.
zapamietajWejscie();
przenosParametryWejscia();
applyTheme(storedTheme());
// Panel osadzony (?widok=panel) nie rejestruje service workera – działa w ramce cudzej strony.
if (new URLSearchParams(window.location.search).get("widok") !== "panel") setupPwa();

const korzen = document.getElementById("root") as HTMLElement;
// Strona z prerenderu (`scripts/prerender.ts`) ma wypełniony `#root` i dane początkowe: przeglądarka
// przejmuje istniejący HTML (hydratacja), zamiast rysować go od nowa. Pustą powłokę rysuje od nowa.
const danePoczatkowe = wczytajDanePoczatkowe();
const drzewo = (dane: typeof danePoczatkowe) => (
  <StrictMode>
    <DostawcaDanych dane={dane}>
      <GranicaBledu>
        <App />
      </GranicaBledu>
    </DostawcaDanych>
  </StrictMode>
);
// Plik prerenderu pasuje tylko do strony produktu i portalu pod tym samym adresem. Gdy ten sam adres
// otwiera coś innego (panel osadzony `?widok=panel`, parametry wejścia do aplikacji, okno aplikacji),
// HTML z prerenderu znika i aplikacja rysuje się od nowa – bez nieudanej hydratacji.
const widok = parseRoute(window.location.pathname, window.location.search, jestOknemAplikacji()).view;
const zgodny =
  danePoczatkowe !== null &&
  danePoczatkowe.sciezka === window.location.pathname.replace(/(.)\/+$/, "$1") &&
  (widok === "landing" || widok === "portal");
if (zgodny && korzen.hasChildNodes()) hydrateRoot(korzen, drzewo(danePoczatkowe));
else {
  if (korzen.hasChildNodes()) {
    korzen.replaceChildren();
    document.documentElement.removeAttribute("data-prerender");
  }
  createRoot(korzen).render(drzewo(zgodny ? danePoczatkowe : null));
}
