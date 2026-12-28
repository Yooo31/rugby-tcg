import type { APIRoute } from "astro";

/** Blason du club à deviner, avant qu'il n'apparaisse. */
export const GET: APIRoute = () =>
  new Response(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 116"><path d="M50 4 92 16V58C92 86 72 104 50 112 28 104 8 86 8 58V16Z" fill="#05090d" stroke="#f2c14e" stroke-width="3"/><path d="M37 46a13.500 13.500 0 1 1 20 12c-5 3-7 5-7 11" fill="none" stroke="#f2c14e" stroke-width="9" stroke-linecap="round"/><circle cx="50" cy="84" r="5.500" fill="#f2c14e"/></svg>`,
  );
