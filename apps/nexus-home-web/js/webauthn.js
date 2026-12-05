// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/js/webauthn.js
// Responsibility:   Implements webauthn.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Klucze dostępu (WebAuthn) w przeglądarce: przeliczanie base64url i wywołania navigator.credentials.
// Zaplecze wymienia się z przeglądarką wyłącznie tekstem base64url.

export const kluczeDostepuObslugiwane = () =>
  Boolean(window.PublicKeyCredential && navigator.credentials && navigator.credentials.create);

export const naBajty = (tekst) => {
  const standardowy = tekst.replace(/-/g, "+").replace(/_/g, "/");
  const binarny = atob(standardowy + "=".repeat((4 - (standardowy.length % 4)) % 4));
  return Uint8Array.from(binarny, (znak) => znak.charCodeAt(0));
};

export const naTekst = (bufor) => {
  const bajty = new Uint8Array(bufor);
  let binarny = "";
  bajty.forEach((bajt) => { binarny += String.fromCharCode(bajt); });
  return btoa(binarny).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const komunikatBledu = (blad) => {
  if (blad && blad.name === "NotAllowedError") {
    return "Operacja została anulowana albo trwała za długo. Spróbuj jeszcze raz.";
  }
  if (blad && blad.name === "InvalidStateError") return "Ten klucz dostępu jest już zapisany na koncie.";
  if (blad && blad.name === "NotSupportedError") return "To urządzenie nie obsługuje takiego klucza dostępu.";
  return "Nie udało się skorzystać z klucza dostępu. Spróbuj jeszcze raz albo użyj innej metody.";
};

/** Rejestracja klucza: `opcje` z zaplecza → dane do wysłania albo `{ blad }`. */
export async function utworzKlucz(opcje) {
  try {
    const poswiadczenie = await navigator.credentials.create({
      publicKey: {
        ...opcje,
        challenge: naBajty(opcje.challenge),
        user: { ...opcje.user, id: naBajty(opcje.user.id) },
        excludeCredentials: opcje.excludeCredentials.map((klucz) => ({ ...klucz, id: naBajty(klucz.id) })),
      },
    });
    return {
      dane: {
        client_data_json: naTekst(poswiadczenie.response.clientDataJSON),
        attestation_object: naTekst(poswiadczenie.response.attestationObject),
      },
    };
  } catch (blad) {
    return { blad: komunikatBledu(blad) };
  }
}

/** Logowanie kluczem: `opcje` z zaplecza → dane do wysłania albo `{ blad }`. */
export async function uzyjKlucza(opcje) {
  try {
    const asercja = await navigator.credentials.get({
      publicKey: {
        ...opcje,
        challenge: naBajty(opcje.challenge),
        allowCredentials: opcje.allowCredentials.map((klucz) => ({ ...klucz, id: naBajty(klucz.id) })),
      },
    });
    return {
      dane: {
        id: naTekst(asercja.rawId),
        client_data_json: naTekst(asercja.response.clientDataJSON),
        authenticator_data: naTekst(asercja.response.authenticatorData),
        signature: naTekst(asercja.response.signature),
        user_handle: asercja.response.userHandle ? naTekst(asercja.response.userHandle) : "",
      },
    };
  } catch (blad) {
    return { blad: komunikatBledu(blad) };
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
