// Regulamin świadczenia usług: treść z tresc-prawna.ts, wersje archiwalne i układ w StronaDokumentu.

import { REGULAMIN } from "../tresc-prawna";
import { sciezka } from "../trasy";
import { StronaDokumentu } from "./StronaDokumentu";

export function Regulamin() {
  return (
    <StronaDokumentu
      kod="regulamin"
      dokument={REGULAMIN}
      adres="/portal/regulamin"
      powiazane={[
        { adres: "/portal/prywatnosc", nazwa: "Polityka prywatności" },
        { adres: "/portal/cookies", nazwa: "Pliki cookie" },
        { adres: sciezka("cennik"), nazwa: "Cennik" },
      ]}
    />
  );
}
