/**
 * Relit le site construit (`dist`) comme le ferait Google : titres et
 * descriptions uniques et à la bonne longueur, un seul h1, données structurées
 * valides, aucun lien ni aucune image qui ne mène nulle part.
 */
import { existsSync, globSync, readFileSync } from "node:fs";

const DIST = new URL("../dist/", import.meta.url);
/** Au-delà, Google coupe. */
const TITRE_MAX = 62;
const DESCRIPTION_MAX = 160;
const PAGES_MIN = 50;

const defauts = [];
const vus = new Map();
const pages = globSync("**/*.html", { cwd: DIST });
if (pages.length < PAGES_MIN)
  defauts.push(`${pages.length} pages seulement : il en manque`);

function unique(page, quoi, texte) {
  if (!texte) return defauts.push(`${page} : ${quoi} absent`);
  const cle = `${quoi} ${texte}`;
  if (vus.has(cle)) defauts.push(`${page} : même ${quoi} que ${vus.get(cle)}`);
  vus.set(cle, page);
}

for (const page of pages) {
  const html = readFileSync(new URL(page, DIST), "utf8");
  const titre = /<title>(.*?)<\/title>/s.exec(html)?.[1];
  const description = /name="description" content="(.*?)"/.exec(html)?.[1];
  unique(page, "titre", titre);
  unique(page, "description", description);
  if (titre?.length > TITRE_MAX) defauts.push(`${page} : titre trop long`);
  if (description?.length > DESCRIPTION_MAX)
    defauts.push(`${page} : description trop longue`);
  if (html.match(/<h1[\s>]/g)?.length !== 1)
    defauts.push(`${page} : il faut un h1, et un seul`);
  for (const [, json] of html.matchAll(
    /<script type="application\/ld\+json">(.*?)<\/script>/gs,
  ))
    JSON.parse(json);
  for (const [, cible] of html.matchAll(/(?:href|src)="(\/[^"#]*)/g)) {
    const fichier = cible.slice(1) + (cible.endsWith("/") ? "index.html" : "");
    if (!existsSync(new URL(fichier, DIST)))
      defauts.push(`${page} : ${cible} n'existe pas`);
  }
}

if (defauts.length > 0) {
  console.error(defauts.join("\n"));
  process.exit(1);
}
console.log(`${pages.length} pages relues, aucun défaut.`);
