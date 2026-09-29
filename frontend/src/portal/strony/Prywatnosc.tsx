// Polityka prywatności: treść z tresc-prawna.ts, wersje archiwalne i układ w StronaDokumentu.

import { POLITYKA_PRYWATNOSCI } from "../tresc-prawna";
import { sciezka } from "../trasy";
import { StronaDokumentu } from "./StronaDokumentu";

export function Prywatnosc() {
  return (
    <StronaDokumentu
      kod="prywatnosc"
      dokument={POLITYKA_PRYWATNOSCI}
      adres="/portal/prywatnosc"
      powiazane={[
        { adres: "/portal/regulamin", nazwa: "Regulamin" },
        { adres: "/portal/cookies", nazwa: "Pliki cookie" },
        { adres: sciezka("kontakt"), nazwa: "Kontakt" },
      ]}
    />
  );
}
