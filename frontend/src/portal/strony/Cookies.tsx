// Informacja o plikach cookie: treść z tresc-prawna.ts, wersje archiwalne i układ w StronaDokumentu.

import { COOKIES } from "../tresc-prawna";
import { sciezka } from "../trasy";
import { StronaDokumentu } from "./StronaDokumentu";

export function Cookies() {
  return (
    <StronaDokumentu
      kod="cookies"
      dokument={COOKIES}
      adres="/portal/cookies"
      powiazane={[
        { adres: "/portal/regulamin", nazwa: "Regulamin" },
        { adres: "/portal/prywatnosc", nazwa: "Polityka prywatności" },
        { adres: sciezka("kontakt"), nazwa: "Kontakt" },
      ]}
    />
  );
}
