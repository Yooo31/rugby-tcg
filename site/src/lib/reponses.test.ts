import { describe, expect, it } from "vitest";
import {
  DEPARTEMENTS_DU_SITE,
  DIVISIONS_DU_SITE,
  REGIONS_DU_SITE,
  SAISON,
} from "./catalogue";
import { repondreDivision, repondreLieu } from "./reponses";

describe("première phrase d'une page de clubs", () => {
  it("dit le lieu, le nombre de clubs et la saison", () => {
    const lieux = [...REGIONS_DU_SITE, ...DEPARTEMENTS_DU_SITE].filter(
      ({ clubs }) => clubs.length > 1,
    );
    for (const lieu of lieux)
      expect(repondreLieu(lieu)).toBe(
        `On compte ${lieu.clubs.length} clubs de rugby ${lieu.dans} entre le Top 14 et la Fédérale 3, pour la saison ${SAISON}.`,
      );
  });

  it("nomme le club quand il est seul", () => {
    const [club] = REGIONS_DU_SITE[0]!.clubs;
    const phrase = repondreLieu({ dans: "en Corse", clubs: [club!] });
    expect(phrase).toMatch(/^Un seul club de rugby joue en Corse/);
    expect(phrase).toContain(club!.nom);
  });

  it("situe la division, de la première à la dernière", () => {
    const premiere = DIVISIONS_DU_SITE[0]!;
    const derniere = DIVISIONS_DU_SITE.at(-1)!;
    expect(repondreDivision(premiere, false)).toBe(
      `${premiere.clubs.length} clubs de rugby jouent en Top 14 pour la saison ${SAISON} : c’est le plus haut niveau du rugby français.`,
    );
    expect(repondreDivision(derniere, true)).toMatch(
      /c’est le 7e niveau du rugby français, juste au-dessus des championnats régionaux\.$/,
    );
  });
});
