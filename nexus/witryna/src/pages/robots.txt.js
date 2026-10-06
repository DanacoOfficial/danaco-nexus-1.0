import { robots } from "../lib/kanaly.js";

export const GET = () => new Response(robots(), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
