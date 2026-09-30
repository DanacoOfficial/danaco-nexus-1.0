// Strona „Nie znaleziono strony”: wspólny komponent portalu i aplikacji.
//
// Kontrakt:
//   <NieZnalezionoStrony />                        – wystarcza; bez wymaganych props.
//   adres?     adres, którego nie ma (pokazany w treści; bez niego zdanie o adresie znika).
//   nawiguj?   przejście bez przeładowania (portal przekazuje własne); bez niego odnośniki
//              przeładowują stronę, więc komponent działa też poza portalem (trasa notFound).
//   children?  dodatek pod przyciskami (portal dokłada spis sekcji).
// Strona ma znacznik noindex z tego samego mechanizmu co reszta portalu (`usePozycjonowanie`).
// Adres strony produktu ustala efekt po zamontowaniu: pierwszy render (także prerender) daje „/”,
// bo w oknie aplikacji „/” jest startem aplikacji, a stroną produktu jest „/start”.

import { useEffect, useState, type ReactNode } from "react";
import { jestOknemAplikacji } from "../pwa";
import { adresStronyProduktu } from "../shell/route";
import { usePozycjonowanie } from "./seo";
import { sciezka } from "./trasy";
import { DostawcaNawigacji, OdsylaczPrzycisk, type Nawigacja } from "./ui";

const przeladuj: Nawigacja = (adres) => window.location.assign(adres);

export function NieZnalezionoStrony({
  adres,
  nawiguj,
  children,
}: {
  adres?: string;
  nawiguj?: Nawigacja;
  children?: ReactNode;
}) {
  usePozycjonowanie({
    tytul: "Nie znaleziono strony",
    opis: "Pod tym adresem nie ma strony Danaco Nexus. Wróć na stronę produktu, do portalu albo napisz do nas.",
    sciezka: adres ?? "/",
    noindex: true,
  });
  const [adresProduktu, ustawAdresProduktu] = useState("/");
  useEffect(() => ustawAdresProduktu(adresStronyProduktu(jestOknemAplikacji())), []);
  return (
    <DostawcaNawigacji nawiguj={nawiguj ?? przeladuj}>
      <div className="py-16">
        <h1 tabIndex={-1} id="portal-tytul" className="font-heading text-3xl font-semibold text-fg outline-none focus-visible:outline-none">
          Tu nic nie ma – ale Nexus czeka obok
        </h1>
        <p className="mt-4 max-w-2xl text-muted">
          {adres ? (
            <>
              Adres <span className="text-fg">{adres}</span> nie prowadzi do żadnej strony – mógł się zmienić albo zawiera
              literówkę.{" "}
            </>
          ) : (
            "Ten adres nie prowadzi do żadnej strony – mógł się zmienić albo zawiera literówkę. "
          )}
          Wróć na start: powiedz, co zrobić, i odbierz gotowe.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <OdsylaczPrzycisk adres={adresProduktu}>Strona produktu</OdsylaczPrzycisk>
          <OdsylaczPrzycisk adres={sciezka("glowna")} wariant="drugorzedny">
            Portal
          </OdsylaczPrzycisk>
          <OdsylaczPrzycisk adres={sciezka("kontakt")} wariant="drugorzedny">
            Kontakt
          </OdsylaczPrzycisk>
        </div>
        {children}
      </div>
    </DostawcaNawigacji>
  );
}
