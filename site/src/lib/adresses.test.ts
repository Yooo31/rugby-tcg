import { describe, expect, it } from "vitest";
import vercel from "../../vercel.json";
import {
  DEPARTEMENTS_DU_SITE,
  DIVISIONS_DU_SITE,
  REGIONS_DU_SITE,
} from "./catalogue";

/**
 * Adresses de l'annuaire déjà publiées : Google et d'autres sites y mènent.
 * On en ajoute, on n'en retire jamais (docs/site.md, « Changement de saison »).
 */
const PUBLIEES = [
  "/clubs/departement/ain/",
  "/clubs/departement/ardeche/",
  "/clubs/departement/aude/",
  "/clubs/departement/bouches-du-rhone/",
  "/clubs/departement/charente-maritime/",
  "/clubs/departement/correze/",
  "/clubs/departement/dordogne/",
  "/clubs/departement/drome/",
  "/clubs/departement/essonne/",
  "/clubs/departement/gers/",
  "/clubs/departement/gironde/",
  "/clubs/departement/haute-garonne/",
  "/clubs/departement/hautes-pyrenees/",
  "/clubs/departement/hauts-de-seine/",
  "/clubs/departement/herault/",
  "/clubs/departement/isere/",
  "/clubs/departement/landes/",
  "/clubs/departement/loire-atlantique/",
  "/clubs/departement/lot-et-garonne/",
  "/clubs/departement/paris/",
  "/clubs/departement/puy-de-dome/",
  "/clubs/departement/pyrenees-atlantiques/",
  "/clubs/departement/pyrenees-orientales/",
  "/clubs/departement/rhone/",
  "/clubs/departement/saone-et-loire/",
  "/clubs/departement/tarn/",
  "/clubs/departement/tarn-et-garonne/",
  "/clubs/departement/var/",
  "/clubs/departement/vaucluse/",
  "/clubs/division/federale-1/",
  "/clubs/division/federale-2/",
  "/clubs/division/federale-3/",
  "/clubs/division/nationale/",
  "/clubs/division/nationale-2/",
  "/clubs/division/pro-d2/",
  "/clubs/division/top-14/",
  "/clubs/region/auvergne-rhone-alpes/",
  "/clubs/region/bourgogne-franche-comte/",
  "/clubs/region/bretagne/",
  "/clubs/region/centre-val-de-loire/",
  "/clubs/region/corse/",
  "/clubs/region/grand-est/",
  "/clubs/region/hauts-de-france/",
  "/clubs/region/ile-de-france/",
  "/clubs/region/normandie/",
  "/clubs/region/nouvelle-aquitaine/",
  "/clubs/region/occitanie/",
  "/clubs/region/pays-de-la-loire/",
  "/clubs/region/provence-alpes-cote-d-azur/",
];

const pages = new Set(
  (
    [
      ["departement", DEPARTEMENTS_DU_SITE],
      ["division", DIVISIONS_DU_SITE],
      ["region", REGIONS_DU_SITE],
    ] as const
  ).flatMap(([sorte, lieux]) =>
    lieux.map(({ slug }) => `/clubs/${sorte}/${slug}/`),
  ),
);
const { redirects = [] } = vercel as {
  redirects?: { source: string; destination: string }[];
};
const redirigees = new Map(
  redirects.map(({ source, destination }) => [source, destination]),
);

describe("adresses de l'annuaire", () => {
  it("restent les mêmes d'une saison à l'autre", () => {
    const perdues = PUBLIEES.filter(
      (adresse) =>
        !pages.has(adresse) && !pages.has(redirigees.get(adresse) ?? ""),
    );
    expect(
      perdues,
      "Ces pages n'existent plus : redirigez chacune vers sa région dans site/vercel.json (redirects)",
    ).toEqual([]);
  });

  it("ne redirigent pas une page qui existe", () => {
    expect([...pages].filter((adresse) => redirigees.has(adresse))).toEqual([]);
  });

  it("sont toutes suivies", () => {
    const connues = new Set(PUBLIEES);
    expect(
      [...pages].filter((adresse) => !connues.has(adresse)),
      "Nouvelles pages : ajoutez-les à PUBLIEES",
    ).toEqual([]);
  });
});
