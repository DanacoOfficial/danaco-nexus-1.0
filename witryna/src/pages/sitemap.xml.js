import { mapaWitryny } from "../lib/kanaly.js";

export const GET = () => new Response(mapaWitryny(), { headers: { "Content-Type": "application/xml; charset=utf-8" } });
