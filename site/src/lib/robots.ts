/**
 * Robots nommés dans `robots.txt`, tous autorisés. `*` les couvre déjà : les
 * nommer rend le choix explicite, et chacun se règle sans toucher aux autres.
 * https://developers.openai.com/api/docs/bots
 */
const ROBOTS = [
  // Recherche de ChatGPT : l'écarter ferait sortir le site de ses réponses.
  "OAI-SearchBot",
  // Entraînement des modèles d'OpenAI : que le jeu y soit connu nous sert.
  "GPTBot",
  "Bingbot",
  "Googlebot",
  "*",
] as const;

/** Un groupe pour tous : un robot nommé ignore les règles écrites pour `*`. */
export function robotsTxt(site: URL): string {
  return [
    ...ROBOTS.map((robot) => `User-agent: ${robot}`),
    "Allow: /",
    "",
    `Sitemap: ${new URL("sitemap-index.xml", site).href}`,
    "",
  ].join("\n");
}
