// Ograniczony ruch odczytywany w renderze bez rozjazdu z HTML-em z prerenderu.

import { ograniczonyRuch } from "../preferencje";
import { useRenderZPrerenderu } from "../prerender/kontekst";

/**
 * Czy ruch ma być ograniczony – do użycia w renderze. Na serwerze i w pierwszym renderze
 * hydratacji zwraca `false` (tak rysuje się strona z prerenderu), potem – jak `ograniczonyRuch()`.
 * W zwykłym renderze przeglądarki od razu wartość rzeczywista.
 */
export function useOgraniczonyRuch(): boolean {
  const zPrerenderu = useRenderZPrerenderu();
  return zPrerenderu ? false : ograniczonyRuch();
}
