// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/components/panel-saml/panel-saml.js
// Responsibility:   Implements panel-saml.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie } from "../../js/api.js";
import { el, zablokowany } from "../../js/elements.js";

const ADRES = "/api/account/organization/sso-saml";

const pole = (id, etykieta, wejscie, podpowiedz = "") => el("div", { class: "pole" },
  el("label", { for: id, tekst: etykieta }), wejscie,
  podpowiedz ? el("p", { class: "podpowiedz", id: `${id}-podp`, tekst: podpowiedz }) : null);

/**
 * Sekcja „Logowanie SAML” panelu konta, widoczna tylko administratorowi organizacji: dane usługodawcy do wpisania
 * u dostawcy tożsamości oraz zapis jego konfiguracji (identyfikator, adres, certyfikat podpisu, domeny).
 * Odbiór odpowiedzi SAML jest wyłączony, dopóki platforma nie ma zatwierdzonej biblioteki podpisu XML.
 * Zwraca `{ odswiez }`; kontekst: `wylogowano()`.
 */
export function zamontuj(korzen, kontekst) {
  korzen.classList.add("panel-saml");
  korzen.setAttribute("aria-labelledby", "saml-tytul");
  const komunikat = el("p", { class: "panel-saml-komunikat komunikat", role: "status" });
  const zawartosc = el("div", { class: "panel-saml-zawartosc" });
  korzen.replaceChildren(el("h2", { id: "saml-tytul", tekst: "Logowanie SAML" }), komunikat, zawartosc);

  const pokaz = (tekst, blad = false) => {
    komunikat.textContent = tekst;
    komunikat.classList.toggle("komunikat--sukces", Boolean(tekst) && !blad);
    komunikat.setAttribute("role", blad ? "alert" : "status");
  };

  function daneUslugodawcy(uslugodawca) {
    return el("dl", { class: "dane" },
      ...[["Identyfikator usługodawcy (Entity ID)", uslugodawca.entity_id],
        ["Adres odbioru odpowiedzi (ACS)", uslugodawca.adres_acs],
        ["Metadane", uslugodawca.adres_metadanych],
        ["Format identyfikatora użytkownika", uslugodawca.format_nameid]]
        .map(([nazwa, wartosc]) => el("div", {}, el("dt", { tekst: nazwa }), el("dd", { class: "panel-saml-wartosc", tekst: wartosc }))));
  }

  function formularz(konfiguracja) {
    const idp = el("input", { id: "saml-idp", type: "text", maxlength: "500", required: true, value: konfiguracja?.idp_entity_id || "" });
    const url = el("input", { id: "saml-url", type: "url", maxlength: "500", required: true, value: konfiguracja?.idp_sso_url || "", "aria-describedby": "saml-url-podp" });
    const certyfikat = el("textarea", { id: "saml-certyfikat", rows: "6", required: true, spellcheck: "false" });
    certyfikat.value = (konfiguracja?.certyfikaty || []).map((wpis) => wpis.pem).join("\n");
    const domeny = el("input", { id: "saml-domeny", type: "text", value: (konfiguracja?.domeny || []).join(", "), "aria-describedby": "saml-domeny-podp" });
    const blad = el("p", { class: "komunikat", role: "alert" });
    const zapisz = el("button", { class: "przycisk przycisk--glowny", type: "submit", tekst: "Zapisz konfigurację" });
    const wezel = el("form", { class: "panel-saml-formularz formularz formularz--w-karcie", novalidate: true },
      pole("saml-idp", "Identyfikator dostawcy tożsamości (Entity ID)", idp),
      pole("saml-url", "Adres logowania dostawcy", url, "Pełny adres zaczynający się od https://."),
      pole("saml-certyfikat", "Certyfikat podpisu dostawcy (PEM)", certyfikat),
      pole("saml-domeny", "Domeny adresów e-mail organizacji", domeny, "Oddziel przecinkami, na przykład firma.pl, firma.com."),
      blad, zapisz);
    wezel.addEventListener("submit", async (zdarzenie) => {
      zdarzenie.preventDefault();
      blad.textContent = "";
      await zablokowany(zapisz, async () => {
        const wynik = await zadanie("PUT", ADRES, {
          idp_entity_id: idp.value,
          idp_sso_url: url.value,
          certyfikaty: certyfikat.value.split(/(?=-----BEGIN CERTIFICATE-----)/).map((tekst) => tekst.trim()).filter(Boolean),
          domeny: domeny.value.split(",").map((tekst) => tekst.trim()).filter(Boolean),
          wlaczone: false,
        });
        if (wynik.status === 401) return kontekst.wylogowano();
        if (!wynik.ok) {
          blad.textContent = wynik.komunikat;
          return undefined;
        }
        await wczytaj(false);
        return pokaz("Konfiguracja została zapisana.");
      });
    });
    return wezel;
  }

  async function wczytaj(czysc = true) {
    if (czysc) pokaz("");
    zawartosc.replaceChildren(el("p", { class: "stan-listy", role: "status", tekst: "Wczytuję konfigurację…" }));
    const wynik = await zadanie("GET", ADRES);
    if (wynik.status === 401) return kontekst.wylogowano();
    if (wynik.status === 403 || wynik.status === 404 || (wynik.ok && (wynik.dane?.wylaczone || wynik.dane?.dostepne === false))) {
      // Konto bez organizacji, bez roli administratora albo etap bez Nexusa nie ma czego konfigurować: sekcja znika.
      korzen.hidden = true;
      return undefined;
    }
    if (!wynik.ok) {
      const ponow = el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Spróbuj ponownie" });
      ponow.addEventListener("click", () => wczytaj());
      zawartosc.replaceChildren(el("p", { class: "komunikat", role: "alert", tekst: wynik.komunikat }), ponow);
      return undefined;
    }
    korzen.hidden = false;
    zawartosc.replaceChildren(
      el("p", { class: "tekst-pomocniczy", tekst: "Wpisz poniższe wartości u dostawcy tożsamości organizacji, a jego dane zapisz tutaj. Odbiór odpowiedzi SAML włączymy po zatwierdzeniu biblioteki weryfikacji podpisu, więc logowanie tą drogą jeszcze nie działa." }),
      daneUslugodawcy(wynik.dane.uslugodawca),
      formularz(wynik.dane.konfiguracja));
    return undefined;
  }

  return { odswiez: wczytaj };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
