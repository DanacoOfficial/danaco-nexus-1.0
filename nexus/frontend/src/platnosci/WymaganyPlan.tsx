// Odmowa 402 dla planu bez asystenta Nexus: stan konta, nie awaria — powód od serwera i wybór
// planu w panelu konta Nexus Home (nowa karta, żeby rozmowa została na miejscu).

import { useId } from "react";
import { buttonClass } from "../modules/_biuro/ui";
import { Button } from "../ui";

export function WymaganyPlan({
  komunikat,
  plany,
  onZamknij,
}: {
  komunikat: string;
  plany: string;
  onZamknij?: () => void;
}) {
  const naglowek = useId();
  return (
    <section
      role="alert"
      aria-labelledby={naglowek}
      className="rounded-2xl border border-warning/50 bg-raised p-4 shadow-lg"
    >
      <h2 id={naglowek} className="font-heading text-base font-semibold text-fg">
        Twój plan nie obejmuje asystenta
      </h2>
      <p className="mt-1 text-sm text-muted">{komunikat}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={plany} target="_blank" rel="noopener" className={buttonClass.primary}>
          Wybierz plan
        </a>
        {onZamknij && (
          <Button variant="ghost" onClick={onZamknij}>
            Zamknij
          </Button>
        )}
      </div>
    </section>
  );
}
