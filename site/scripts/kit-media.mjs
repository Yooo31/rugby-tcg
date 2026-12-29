/**
 * Fabrique le kit média des partenaires, `public/kit-media-rugby-tcg.pdf`.
 * Usage : pnpm --filter site kit-media (Playwright installé). À relancer à chaque
 * saison, ou quand le logo, les visuels ou les offres changent.
 *
 * Les nombres de clubs viennent du catalogue. Aucune audience n'y est avancée tant
 * que le jeu n'est pas ouvert. Les offres sont des propositions : l'album sur
 * mesure et la mention « sponsorisé » restent à développer au premier partenaire.
 */
import { existsSync, readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const PUBLIC = new URL("../public/", import.meta.url);
const SORTIE = new URL("kit-media-rugby-tcg.pdf", PUBLIC);
/** Diapositive 16:9 : se lit à l'écran comme sur un téléphone couché. */
const LARGEUR = 1280;
const HAUTEUR = 720;

const { season, clubs } = JSON.parse(
  readFileSync(
    new URL("../../src/data/catalog/clubs.wikipedia.json", import.meta.url),
    "utf8",
  ),
);
const EN_FEDERALE = clubs.filter(({ division }) =>
  division.startsWith("federale"),
).length;
const DIVISIONS = new Set(clubs.map(({ division }) => division)).size;

const donnee = (chemin, type) =>
  `data:${type};base64,${readFileSync(new URL(chemin, PUBLIC)).toString("base64")}`;
const image = (nom) => donnee(`accueil/${nom}.webp`, "image/webp");
const police = (nom) => donnee(`fonts/${nom}.woff2`, "font/woff2");
const LOGO = donnee("favicon.svg", "image/svg+xml");

const STYLE = `
@font-face { font-family: Barlow; src: url(${police("barlow-800")}); font-weight: 800; }
@font-face { font-family: Barlow; src: url(${police("barlow-700")}); font-weight: 700; }
@font-face { font-family: Geist; src: url(${police("geist")}); font-weight: 100 900; }
@page { size: ${LARGEUR}px ${HAUTEUR}px; margin: 0; }
* { box-sizing: border-box; margin: 0; }
body { font: 400 25px/1.45 Geist; color: #eef4f0; -webkit-print-color-adjust: exact; }
section { position: relative; width: ${LARGEUR}px; height: ${HAUTEUR}px; padding: 64px 72px; overflow: hidden; break-after: page; background: #0c2c22; }
section:last-child { break-after: auto; }
h1, h2, h3, .chiffre { font-family: Barlow; font-weight: 800; line-height: 1; }
h1 { font-size: 98px; text-transform: uppercase; }
h2 { font-size: 62px; text-transform: uppercase; }
h3 { font-size: 34px; color: #ffe9a3; }
.doux { color: #b4c4be; }
.marque { display: flex; align-items: center; gap: 16px; font: 800 34px/1 Barlow; text-transform: uppercase; }
.marque img { width: 64px; }
.pied { position: absolute; left: 72px; right: 72px; bottom: 34px; display: flex; justify-content: space-between; font-size: 17px; color: #b4c4be; }
.carte { position: absolute; border-radius: 20px; }
.rang { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 28px; }
.rang img { display: block; height: 312px; margin: 0 0 22px; border-radius: 14px; }
.papier { background: #f7f1dc; color: #1c2b22; border-radius: 22px; padding: 30px; }
.papier h3 { color: #1c2b22; margin-bottom: 12px; }
.papier p { font-size: 22px; line-height: 1.4; }
.chiffre { font-size: 118px; color: #37d67f; }
a { color: inherit; }
`;

const pied = (page) =>
  `<p class="pied"><span>Rugby TCG, kit média, saison ${season}</span><span>${page}</span></p>`;

/** Espace insécable devant la ponctuation double : jamais seule en début de ligne. */
const insecable = (texte) =>
  texte.replaceAll(/(?<=[\p{L}»]) (?=[:;?!](?:[ <]))/gu, "\u00a0");

const PAGES = `
<section style="background: radial-gradient(circle at 74% 45%, #1d6247, #0c2c22 62%)">
  <div class="marque"><img src="${LOGO}" alt="">Rugby TCG</div>
  <h1 style="margin-top: 92px; width: 640px">Le rugby français en cartes</h1>
  <p style="margin-top: 30px; width: 520px; font-size: 29px">Un jeu à collectionner gratuit, sur ${clubs.length} clubs, du Top 14 à la Fédérale 3.</p>
  <img class="carte" src="${image("aviron-bayonnais-epic")}" alt="" style="width: 218px; left: 715px; top: 190px; transform: rotate(-13deg)">
  <img class="carte" src="${image("fc-grenoble-epic")}" alt="" style="width: 218px; left: 1016px; top: 190px; transform: rotate(13deg)">
  <img class="carte" src="${image("stade-toulousain-legendary")}" alt="" style="width: 300px; left: 824px; top: 128px; transform: rotate(-2deg)">
  <p class="pied"><span>Kit média, saison ${season}</span><span>Blasons dessinés pour le jeu : ce ne sont pas les logos des clubs.</span></p>
</section>
<section>
  <h2>Comment on joue</h2>
  <div class="rang" style="margin-top: 32px">
    <div><img src="${image("boosters")}" alt=""><h3>Ouvrir</h3><p>Un booster gratuit de cinq cartes toutes les 4 heures.</p></div>
    <div><img src="${image("classeur")}" alt=""><h3>Collectionner</h3><p>Une carte par club, en quatre raretés.</p></div>
    <div><img src="${image("tour")}" alt=""><h3>Compléter</h3><p>La France s’éclaire, région après région.</p></div>
  </div>
  ${pied(2)}
</section>
<section>
  <h2>Les petits clubs autant que les grands</h2>
  <div class="rang" style="margin-top: 64px">
    <div><p class="chiffre">${clubs.length}</p><p style="margin-top: 12px">clubs seniors masculins, chacun avec sa carte</p></div>
    <div><p class="chiffre">${EN_FEDERALE}</p><p style="margin-top: 12px">jouent en Fédérale, le rugby amateur</p></div>
    <div><p class="chiffre">${DIVISIONS}</p><p style="margin-top: 12px">divisions, du Top 14 à la Fédérale 3</p></div>
  </div>
  <p style="margin-top: 60px; width: 980px">Un club de Fédérale 3 a les mêmes chances de sortir en carte légendaire qu’un club de Top 14. Le jeu s’ouvre dans le navigateur, dès 15 ans, sans rien télécharger. Les achats y sont facultatifs.</p>
  ${pied("Clubs : Wikipédia (CC BY-SA 4.0) · 3")}
</section>
<section>
  <h2>Ce que nous pouvons faire ensemble</h2>
  <div class="rang" style="margin-top: 44px">
    <div class="papier"><h3>Offrir un cadeau</h3><p>Des boosters ou des lingots pour tous les joueurs, à votre nom, pendant quelques jours : un match, un tournoi, une fête de club.</p></div>
    <div class="papier"><h3>Habiller les cartes</h3><p>Un dos de carte à vos couleurs, que les joueurs peuvent équiper et retrouver à chaque ouverture de booster.</p></div>
    <div class="papier"><h3>Créer un album</h3><p>Une sélection de clubs autour de votre événement ou de votre territoire, à compléter.</p></div>
  </div>
  <p style="margin-top: 44px; width: 1060px"><strong>Notre règle :</strong> tout contenu sponsorisé est signalé comme tel dans le jeu, et ne donne aucun avantage. Le prix et le contenu se décident ensemble, selon votre projet.</p>
  ${pied(4)}
</section>
<section style="background: radial-gradient(circle at 80% 50%, #1d6247, #0c2c22 62%)">
  <h2>Parlons-en</h2>
  <p style="margin-top: 36px; width: 680px; font-size: 29px">Je m’appelle Yoan Martins, je suis développeur en Haute-Garonne et je crée Rugby TCG seul. Dites‑moi ce que vous avez en tête.</p>
  <p style="margin-top: 40px; font: 800 44px/1.25 Barlow; color: #ffe9a3"><a href="mailto:contact@yoanmartins.fr" style="text-decoration: none">contact@yoanmartins.fr</a></p>
  <p class="doux" style="margin-top: 44px; width: 680px">Le jeu n’est pas encore ouvert au public. Les chiffres d’audience seront donnés sur demande après son ouverture.</p>
  <img class="carte" src="${LOGO}" alt="" style="width: 330px; left: 868px; top: 170px">
  <p class="pied"><span>Jeu indépendant, sans lien avec la FFR, la LNR ni les clubs cités.</span><span>5</span></p>
</section>`;

/** Chromium déjà présent sur la machine, si Playwright n'a pas le sien. */
const executablePath = process.env["CHROMIUM"];
if (executablePath && !existsSync(executablePath))
  throw new Error(`CHROMIUM introuvable : ${executablePath}`);

const navigateur = await chromium.launch({ executablePath });
const page = await navigateur.newPage({
  viewport: { width: LARGEUR, height: HAUTEUR },
});
await page.setContent(
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Rugby TCG, kit média</title><style>${STYLE}</style></head><body>${insecable(PAGES)}</body></html>`,
);
await page.evaluate(() => document.fonts.ready);
await page.pdf({
  path: SORTIE.pathname,
  preferCSSPageSize: true,
  printBackground: true,
  tagged: true,
});
await navigateur.close();
