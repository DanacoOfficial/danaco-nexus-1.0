// Wejście do aplikacji bez rejestracji: po kliknięciu „Zacznij” serwer zakłada konto próbne,
// a gość trafia do tego samego okna co klient płacący.
//
// Konto powstaje dopiero działaniem użytkownika, nie przy wczytaniu adresu /wyprobuj.
// Zakładane przy samym wczytaniu dawało konta, na których nikt nic nie zrobił (92% kont
// próbnych w dniu audytu): liczyły się do limitu kont z jednego łącza, zajmowały miejsce
// i zawyżały liczbę „aktywacji”. Wystarczyło wejście robota albo podgląd odnośnika.

import { useState } from "react";
import { api, ApiError } from "../api";
import { EkranPrzejscia, ZnakRuchu } from "../ruch";
import { Nawigacja } from "../witryna/Nawigacja";
import { Stopka } from "../witryna/Stopka";
import { useTlo } from "../landing/uzyj";
import { jestOknemAplikacji } from "../pwa";
import { adresStronyProduktu, SCIEZKA } from "../shell/route";
import { Button } from "../ui";

interface Props {
  /** Konto próbne gotowe: powłoka pobiera dane użytkownika i pokazuje aplikację. */
  onWejscie: () => void;
}

type Stan = "powitanie" | "zakladanie" | "gotowe";


export function WejscieGoscia({ onWejscie }: Props) {
  const tlo = useTlo("luk-brama", 0.45);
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
    <div className="landing flex h-full flex-col overflow-y-auto bg-app text-fg">
      <Nawigacja miejsce="portal" odsylacze={[]} adresLogo={adresStronyProduktu(jestOknemAplikacji())} prosty />
    <main className="landing-tlo safe-top flex grow flex-col items-center justify-center gap-6 px-6 pt-28 pb-16 text-center" style={tlo}>
      <ZnakRuchu moment="uruchomienie" rozmiar={72} />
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
          <div className="max-w-2xl space-y-4">
            <h1 className="font-heading text-4xl leading-[1.05] font-bold tracking-tighter text-balance text-fg md:text-6xl">
              Wypróbuj Danaco Nexus bez rejestracji
            </h1>
            <p className="text-lg leading-relaxed text-muted text-pretty">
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
            <Button variant="primary" onClick={zacznij}>
              {blad ? "Spróbuj ponownie" : "Zacznij"}
            </Button>
            <a href={SCIEZKA.aplikacja} className="text-sm text-muted underline-offset-4 hover:underline">
              Mam konto – zaloguj się
            </a>
            <a href={adresStronyProduktu(jestOknemAplikacji())} className="text-sm text-muted underline-offset-4 hover:underline">
              Wróć na stronę
            </a>
          </div>
        </>
      )}
    </main>
      <Stopka miejsce="portal" skrocona />
    </div>
  );
}
