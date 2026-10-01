// „Czat odpowiada – Nexus kończy plikiem” (plan 5.3, A9): to samo polecenie w dwóch oknach;
// zwykły czat odpowiada strumieniem instrukcji, Nexus odhacza kroki i oddaje plik. Pętla 11 s
// w kadrze; przy ograniczonym ruchu oba stany końcowe.

import { useGra } from "./gra";

const KROKI = ["Czytam faktury", "Liczę sumy", "Składam arkusz"];

export function CzatVsNexus() {
  const { wezel, gra } = useGra<HTMLDivElement>();
  return (
    <div ref={wezel} className="anim-karta czat-nexus landing-karta" data-gra={gra ? "true" : "false"}>
      <p className="czat-nexus__polecenie">Zrób z tych faktur zestawienie</p>
      <div className="czat-nexus__okna">
        <div className="czat-nexus__okno czat-nexus__okno--czat">
          <p className="czat-nexus__etykieta">Zwykły czat</p>
          <span aria-hidden="true" className="czat-nexus__strumien">
            {Array.from({ length: 6 }, (_, i) => (
              <i key={i} style={{ "--i": i } as React.CSSProperties} />
            ))}
          </span>
        </div>
        <div className="czat-nexus__okno czat-nexus__okno--nexus">
          <p className="czat-nexus__etykieta">Nexus</p>
          <ol>
            {KROKI.map((k, i) => (
              <li key={k} style={{ "--i": i } as React.CSSProperties}>
                <span aria-hidden="true" className="czat-nexus__haczyk" />
                {k}
              </li>
            ))}
          </ol>
          <p className="czat-nexus__wynik">
            <span className="font-mono">zestawienie-faktur.xlsx</span>
            <span className="czat-nexus__pobierz">Pobierz</span>
          </p>
        </div>
      </div>
    </div>
  );
}
