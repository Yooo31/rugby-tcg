/**
 * Relit le site construit (`dist`) comme le ferait Google : titres et
 * descriptions uniques et à la bonne longueur, un seul h1, données structurées
 * valides, éditeur du jeu déclaré, nom sans variante, aucun lien ni aucune image
 * qui ne mène nulle part, et dans le plan du site la date que la page affiche.
 */
import { existsSync, globSync, readFileSync } from "node:fs";

const DIST = new URL("../dist/", import.meta.url);
/** Au-delà, Google coupe. */
const TITRE_MAX = 62;
const DESCRIPTION_MAX = 160;
const PAGES_MIN = 50;
const ACCUEIL = "index.html";
const NOM = "Rugby TCG";
/** Un identifiant de réseau social (`/@RugbyTCG`) n'est pas le nom mal écrit. */
const ADRESSES = /https?:\/\/[^"'\s<]+/g;
/** Le nom, bien ou mal écrit. Suivi d'un point et d'une lettre, c'est une adresse (rugby-tcg.fr). */
const NOM_OU_VARIANTE = /rugby(?:[\s_-]|&nbsp;)?tcg(?!\.[a-z])/gi;
/** Le code des scripts n'est pas du texte lu ; les données structurées, si. */
const SCRIPTS = /<script(?! type="application\/ld\+json")\b.*?<\/script>/gs;

const plan = new Map(
  readFileSync(new URL("sitemap-0.xml", DIST), "utf8")
    .split("<url>")
    .slice(1)
    .map((url) => [
      new URL(/<loc>(.*?)<\/loc>/.exec(url)[1]).pathname,
      /<lastmod>(.{10})/.exec(url)?.[1],
    ]),
);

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

/** L'accueil dit qui publie le jeu : sans ce lien, Google ne rattache pas le jeu à ses comptes. */
function verifierEditeur(donnees) {
  const deType = (type) =>
    donnees.filter((d) => [d["@type"]].flat().includes(type));
  const [organisation, ...autres] = deType("Organization");
  if (!organisation || autres.length > 0)
    return defauts.push(`${ACCUEIL} : il faut une Organization, et une seule`);
  for (const cle of ["@id", "name", "url", "description", "logo"])
    if (!organisation[cle])
      defauts.push(`${ACCUEIL} : Organization sans ${cle}`);
  if (organisation.name !== NOM)
    defauts.push(`${ACCUEIL} : Organization ne s'appelle pas ${NOM}`);
  if (
    organisation.logo &&
    !existsSync(new URL(new URL(organisation.logo).pathname.slice(1), DIST))
  )
    defauts.push(`${ACCUEIL} : le logo de l'Organization n'existe pas`);
  const { sameAs } = organisation;
  if (
    sameAs !== undefined &&
    !(sameAs.length > 0 && sameAs.every((lien) => lien.startsWith("https://")))
  )
    defauts.push(`${ACCUEIL} : sameAs vide ou sans adresse complète`);
  const [jeu] = deType("VideoGame");
  if (!jeu || jeu.publisher?.["@id"] !== organisation["@id"])
    defauts.push(
      `${ACCUEIL} : le VideoGame n'a pas l'Organization en publisher`,
    );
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
  const donnees = [
    ...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs),
  ].flatMap(([, json]) => JSON.parse(json)["@graph"]);
  if (page === ACCUEIL) verifierEditeur(donnees);
  for (const texte of html.replace(ADRESSES, "").split(SCRIPTS))
    for (const [ecrit] of texte.matchAll(NOM_OU_VARIANTE))
      if (ecrit !== NOM)
        defauts.push(`${page} : « ${ecrit} » au lieu de ${NOM}`);
  const adresse = `/${page.replace(/index\.html$/, "")}`;
  const affichee = /<time datetime="(.*?)"/.exec(html)?.[1];
  // Une page hors de l'annuaire peut porter sa propre date, sans `lastmod`.
  const datee = plan.get(adresse) ?? (adresse.startsWith("/clubs/") || null);
  if (datee && datee !== affichee)
    defauts.push(
      `${page} : ${affichee ?? "aucune date"} sur la page, ${plan.get(adresse) ?? "aucune"} au plan du site`,
    );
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
