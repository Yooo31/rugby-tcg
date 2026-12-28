import { fileURLToPath } from "node:url";
import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";
import { ADRESSE } from "./src/lib/adresse";
import { dateDeLaPage } from "./src/lib/donnees";

/** Le catalogue, le domaine et le dessin des blasons viennent du jeu : une seule source. */
const jeu = fileURLToPath(new URL("../src", import.meta.url));

export default defineConfig({
  site: ADRESSE,
  trailingSlash: "always",
  integrations: [
    sitemap({
      serialize: (page) => ({
        ...page,
        lastmod: dateDeLaPage(new URL(page.url).pathname),
      }),
    }),
  ],
  // Une seule feuille de style courte : dans la page, elle évite un aller-retour.
  build: { inlineStylesheets: "always" },
  vite: { resolve: { alias: { "@": jeu } } },
});
