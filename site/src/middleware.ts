import { defineMiddleware } from "astro:middleware";
import { espaces } from "./lib/typographie";

/** À la construction, chaque page reçoit ses espaces insécables. */
export const onRequest = defineMiddleware(async (_, next) => {
  const reponse = await next();
  if (!reponse.headers.get("content-type")?.includes("text/html"))
    return reponse;
  return new Response(espaces(await reponse.text()), reponse);
});
