// Zgodny adres kanału z aplikacji: ta sama treść Atom co /portal/atom.xml.
import { atom } from "../../lib/kanaly.js";

export const GET = () => new Response(atom(), { headers: { "Content-Type": "application/atom+xml; charset=utf-8" } });
