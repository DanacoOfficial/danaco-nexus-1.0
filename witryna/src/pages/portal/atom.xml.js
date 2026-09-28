import { atom } from "../../lib/kanaly.js";

export const GET = () => new Response(atom(), { headers: { "Content-Type": "application/atom+xml; charset=utf-8" } });
