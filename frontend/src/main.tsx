import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { GranicaBledu } from "./ui/GranicaBledu";
import { przenosParametryWejscia, zapamietajWejscie } from "./lejek/wejscie";
import { setupPwa } from "./pwa";
import { applyTheme, storedTheme } from "./theme";
import "./styles.css";

// Źródło wejścia (plan lejka S17): adres wejścia zapamiętany w pamięci karty, zanim aplikacja
// cokolwiek przestawi, i parametry kampanii dopisywane do odsyłaczy na /wyprobuj i rejestracji.
zapamietajWejscie();
przenosParametryWejscia();
applyTheme(storedTheme());
// Panel osadzony (?widok=panel) nie rejestruje service workera – działa w ramce cudzej strony.
if (new URLSearchParams(window.location.search).get("widok") !== "panel") setupPwa();

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <GranicaBledu>
      <App />
    </GranicaBledu>
  </StrictMode>,
);
