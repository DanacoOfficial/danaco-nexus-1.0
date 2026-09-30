// Stan „dostęp się wyczerpał” w oknie rozmowy.
//
// Serwer odmawia zlecenia (402) i podaje powód. Pokazany jak zwykły błąd wyglądałby na
// awarię, a to jest stan konta z jednym wyjściem — dlatego osobny widok z przejściem do
// przedłużenia zamiast czerwonego paska.
//
// Nie pada tu słowo „kredyty”: jednostka rozliczeniowa jest nasza, nie użytkownika.
// Człowiek ma wiedzieć, że praca stanęła i jak ją wznowić, a nie ile czego mu zabrakło.

import { Button } from "../ui";


export function BrakKredytow({
  komunikat,
  onDokup,
  onZamknij,
}: {
  komunikat: string;
  onDokup: () => void;
  onZamknij: () => void;
}) {
  return (
    <section
      role="alert"
      aria-labelledby="brak-kredytow-naglowek"
      className="rounded-2xl border border-warning/50 bg-raised p-4 shadow-lg"
    >
      <h2 id="brak-kredytow-naglowek" className="font-heading text-base font-semibold text-fg">
        Dostęp się wyczerpał
      </h2>
      <p className="mt-1 text-sm text-muted">{komunikat}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          variant="primary"
          onClick={onDokup}
        >
          Przedłuż dostęp
        </Button>
        <Button variant="secondary" onClick={onZamknij}>
          Zamknij
        </Button>
      </div>
    </section>
  );
}
