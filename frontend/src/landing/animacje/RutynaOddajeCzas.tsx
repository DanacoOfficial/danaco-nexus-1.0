// „Rutyna oddaje czas” (plan 5.3, A8): karty powtarzalnych czynności z akapitu sekcji 06 sypią
// się na stos, dostają haczyk i składają w jedną kartę „Zrobione”, a obok wypełnia się pierścień
// czasu. Pętla 10 s w kadrze; przy ograniczonym ruchu karta „Zrobione” i pełny pierścień.

import { useGra } from "./gra";

const CZYNNOSCI = ["automatyzować powtarzalne zadania", "organizować informacje", "tworzyć dokumenty", "realizować procesy"];

export function RutynaOddajeCzas() {
  const { wezel, gra } = useGra<HTMLDivElement>();
  return (
    <div ref={wezel} className="anim-karta rutyna landing-karta" data-gra={gra ? "true" : "false"}>
      <div className="rutyna__stos">
        {CZYNNOSCI.map((c, i) => (
          <span key={c} className="rutyna__karta" style={{ "--i": i } as React.CSSProperties}>
            <span aria-hidden="true" className="rutyna__haczyk" />
            {c}
          </span>
        ))}
        <span className="rutyna__zrobione">Zrobione</span>
      </div>
      <svg className="rutyna__pierscien" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
        <circle cx="60" cy="60" r="48" className="rutyna__tor" />
        <circle cx="60" cy="60" r="48" className="rutyna__czas" pathLength={100} />
        <circle cx="60" cy="12" r="6" className="rutyna__punkt" />
      </svg>
    </div>
  );
}
