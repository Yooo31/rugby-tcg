import { fileURLToPath } from "node:url";
import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";

/** Le catalogue, le domaine et le dessin des blasons viennent du jeu : une seule source. */
const jeu = fileURLToPath(new URL("../src", import.meta.url));

export default defineConfig({
  site: "https://rugby-tcg.fr",
  trailingSlash: "always",
  integrations: [sitemap()],
  // Une seule feuille de style courte : dans la page, elle évite un aller-retour.
  build: { inlineStylesheets: "always" },
  vite: { resolve: { alias: { "@": jeu } } },
});
