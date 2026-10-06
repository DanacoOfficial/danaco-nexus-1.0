// Odmowa z braku środków (402): stan konta, nie awaria — powód od serwera i dwa wyjścia.
// Bez słowa „kredyty”: jednostka rozliczeniowa jest nasza, nie użytkownika.

import { useId } from "react";
import { Button } from "../ui";
import { useOtwieraniePlanu } from "./brakSrodkow";

export function BrakKredytow({ komunikat, onZamknij }: { komunikat: string; onZamknij?: () => void }) {
  const otworzPlan = useOtwieraniePlanu();
  const naglowek = useId();
  return (
    <section
      role="alert"
      aria-labelledby={naglowek}
      className="rounded-2xl border border-warning/50 bg-raised p-4 shadow-lg"
    >
      <h2 id={naglowek} className="font-heading text-base font-semibold text-fg">
        Za mało środków
      </h2>
      <p className="mt-1 text-sm text-muted">{komunikat}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => otworzPlan("subskrypcja")}>
          Dokup dostęp
        </Button>
        <Button variant="secondary" onClick={() => otworzPlan("plany")}>
          Zmień plan
        </Button>
        {onZamknij && (
          <Button variant="ghost" onClick={onZamknij}>
            Zamknij
          </Button>
        )}
      </div>
    </section>
  );
}
