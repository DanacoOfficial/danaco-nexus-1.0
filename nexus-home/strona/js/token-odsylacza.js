// Token z odsyłacza w wiadomości stoi we fragmencie adresu (`#token=…`), więc nie trafia do dziennika
// serwera ani do nagłówka Referer. Po odczycie znika też z paska adresu i historii przeglądarki.
export function tokenOdsylacza() {
  const token = new URLSearchParams(window.location.hash.slice(1)).get("token") || "";
  if (window.location.hash) {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }
  return token;
}
