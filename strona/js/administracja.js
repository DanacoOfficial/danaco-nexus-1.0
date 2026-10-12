import { przejdz, adresZNext } from "./api.js";
import { zamontuj as zamontujLejek } from "../komponenty/panel-lejek/panel-lejek.js";

// Panel administracji Home (`/administracja`): dostęp ma konto z `NEXUS_HOME_ADMINISTRATORZY`, resztę odsyła zaplecze (403, 404).
zamontujLejek(document.querySelector('[data-komponent="panel-lejek"]'), {
  wylogowano: () => przejdz(adresZNext("/zaloguj", "/administracja"), "/zaloguj"),
}).odswiez();
