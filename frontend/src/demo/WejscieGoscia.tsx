// Wejście do aplikacji bez rejestracji: po kliknięciu „Zacznij” serwer zakłada konto próbne,
// a gość trafia do tego samego okna co klient płacący.
//
// Konto powstaje dopiero działaniem użytkownika, nie przy wczytaniu adresu /wyprobuj.
// Zakładane przy samym wczytaniu dawało konta, na których nikt nic nie zrobił (92% kont
// próbnych w dniu audytu): liczyły się do limitu kont z jednego łącza, zajmowały miejsce
// i zawyżały liczbę „aktywacji”. Wystarczyło wejście robota albo podgląd odnośnika.

import { useState } from "react";
import { api, ApiError } from "../api";
import { Logo } from "../components/icons";
import { EkranPrzejscia } from "../ruch";
import { jestOknemAplikacji } from "../pwa";
import { adresStronyProduktu, SCIEZKA } from "../shell/route";

interface Props {
  /** Konto próbne gotowe: powłoka pobiera dane użytkownika i pokazuje aplikację. */
  onWejscie: () => void;
}

type Stan = "powitanie" | "zakladanie" | "gotowe";

const PRZYCISK =
  "rounded-lg bg-accent-fill px-4 py-2 text-sm font-medium text-on-accent transition-colors hover:bg-accent-fill-hover";

export function WejscieGoscia({ onWejscie }: Props) {
  const [stan, setStan] = useState<Stan>("powitanie");
  const [blad, setBlad] = useState("");

  const zacznij = () => {
    if (stan !== "powitanie") return;
    setBlad("");
    setStan("zakladanie");
    api
      .gosc()
      // Konto gotowe: zanim okno się pokaże, leci to samo ujęcie co po zwykłym logowaniu.
      .then(() => setStan("gotowe"))
      .catch((error: unknown) => {
        // Na ekran trafia tylko komunikat serwera (po polsku); awarie sieci mają treść techniczną.
        const odpowiedzSerwera = error instanceof ApiError ? error.message : "";
        setBlad(
          odpowiedzSerwera ||
            "Nie udało się teraz otworzyć konta próbnego. Sprawdź połączenie i spróbuj ponownie.",
        );
        setStan("powitanie");
      });
  };

  // To samo domknięcie, co po zwykłym logowaniu: znak rysuje się i zapala. Ujęcie
  // `logowanie-*` jest makietą produktu z cudzym adresem i powitaniem „Dzień dobry,
  // Dariuszu” — na koncie próbnym wyglądałoby to jak cudza sesja, nie jak własna.
  if (stan === "gotowe") {
    return <EkranPrzejscia moment="logowanie" etykieta="Otwieranie konta próbnego" onKoniec={onWejscie} />;
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 bg-app px-6 text-center">
      <Logo size={36} />
      {stan === "zakladanie" ? (
        <>
          <p className="text-sm text-muted" role="status" aria-live="polite">
            Przygotowuję Twoje konto próbne…
          </p>
          <div className="h-1 w-40 overflow-hidden rounded-full bg-raised">
            <div className="pasek-czekania h-full w-1/3 rounded-full bg-accent" />
          </div>
        </>
      ) : (
        <>
          <div className="max-w-md space-y-2">
            <h1 className="font-heading text-2xl text-fg">Wypróbuj Danaco Nexus bez rejestracji</h1>
            <p className="text-sm text-muted">
              Dostajesz tymczasowe konto próbne i to samo okno co klienci: rozmowę z asystentem, pliki
              i programy serwera. Po okresie próbnym konto znika razem ze swoimi plikami.
            </p>
          </div>
          {blad && (
            // Bez roli „alert” czytnik ekranu nie ogłosiłby niepowodzenia (WCAG 2.2, 4.1.3).
            <p role="alert" className="max-w-md text-sm text-fg">
              {blad}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button type="button" onClick={zacznij} className={PRZYCISK}>
              {blad ? "Spróbuj ponownie" : "Zacznij"}
            </button>
            <a href={SCIEZKA.aplikacja} className="text-sm text-muted underline-offset-4 hover:underline">
              Mam konto — zaloguj się
            </a>
            <a href={adresStronyProduktu(jestOknemAplikacji())} className="text-sm text-muted underline-offset-4 hover:underline">
              Wróć na stronę
            </a>
          </div>
        </>
      )}
    </div>
  );
}
