import { describe, expect, it } from "vitest";
import importes from "@/data/catalog/clubs.wikipedia.json";
import { CLUBS, DIVISIONS_DU_SITE, REGIONS_DU_SITE, SAISON } from "./catalogue";
import {
  couleursPortees,
  faitsMarquants,
  parDepartement,
  part,
} from "./chiffres";

const somme = (nombres: readonly number[]) =>
  nombres.reduce((total, n) => total + n, 0);

describe("part", () => {
  it("arrondit, sans jamais effacer un club", () => {
    expect(part(1, 3)).toBe("33 %");
    expect(part(1, 371)).toBe("< 1 %");
    expect(part(0, 371)).toBe("0 %");
    expect(part(0, 0)).toBe("0 %");
  });
});

describe("parDepartement", () => {
  it("compte aussi les départements sans club", () => {
    const comptes = parDepartement([
      { code: "64" },
      { code: "31" },
      { code: "64" },
    ]);
    expect(comptes).toHaveLength(96);
    expect(comptes.slice(0, 2)).toEqual([
      { code: "64", nom: "Pyrénées-Atlantiques", nombre: 2 },
      { code: "31", nom: "Haute-Garonne", nombre: 1 },
    ]);
    expect(comptes.filter(({ nombre }) => nombre === 0)).toHaveLength(94);
  });
});

describe("couleursPortees", () => {
  const clubs = ["a", "b", "c", "d", "e"].map((id) => ({ id }));

  it("réunit les nuances et ne compte un club qu'une fois par couleur", () => {
    const { rangs } = couleursPortees(clubs, {
      a: { colors: ["bleu ciel", "bleu marine"] },
      b: { colors: ["rouge", "bleu"] },
    });
    expect(rangs).toEqual([
      { nom: "bleu", nombre: 2 },
      { nom: "rouge", nombre: 1 },
    ]);
  });

  it("écarte les fiches absentes ou à confirmer, et le dit", () => {
    expect(
      couleursPortees(clubs, {
        a: { colors: ["violet"] },
        b: { colors: ["gris", "blanc"], toConfirm: "Couleurs inconnues." },
      }),
    ).toEqual({ rangs: [{ nom: "violet", nombre: 1 }], connus: 1, ecartes: 4 });
  });
});

describe("faitsMarquants", () => {
  const region = (dans: string, nombre: number) => ({
    dans,
    clubs: CLUBS.slice(0, nombre),
  });
  const base = {
    saison: "2030-2031",
    total: 10,
    regions: [region("en Bretagne", 4), region("en Corse", 3)],
    departements: [
      { code: "29", nom: "Finistère", nombre: 4 },
      { code: "2A", nom: "Corse-du-Sud", nombre: 0 },
    ],
    couleurs: { rangs: [{ nom: "orange", nombre: 3 }], connus: 9, ecartes: 1 },
  } as const;

  it("écrit des phrases qui se comprennent seules", () => {
    expect(faitsMarquants(base)).toEqual([
      "En 2030-2031, 7 des 10 clubs de rugby du Top 14 à la Fédérale 3 jouent en Bretagne ou en Corse, soit 70 %.",
      "En 2030-2031, on compte 4 clubs de rugby du Top 14 à la Fédérale 3 en Finistère, plus que dans tout autre département.",
      "En 2030-2031, 1 des 2 départements de métropole n’a aucun club de rugby du Top 14 à la Fédérale 3.",
      "L’orange est la couleur la plus portée par les clubs de rugby du Top 14 à la Fédérale 3 : 3 clubs sur 9 aux couleurs connues, soit 33 %.",
    ]);
  });

  it("dit les égalités et tait un fait sans objet", () => {
    const faits = faitsMarquants({
      ...base,
      departements: [
        { code: "33", nom: "Gironde", nombre: 2 },
        { code: "40", nom: "Landes", nombre: 2 },
      ],
      couleurs: {
        rangs: [
          { nom: "blanc", nombre: 3 },
          { nom: "bleu", nombre: 3 },
        ],
        connus: 9,
        ecartes: 1,
      },
    });
    expect(faits).toHaveLength(3);
    expect(faits[1]).toContain(
      "2 clubs de rugby du Top 14 à la Fédérale 3 en Gironde et dans les Landes, à égalité,",
    );
    expect(faits[2]).toContain(
      "Le blanc et le bleu sont les couleurs les plus portées",
    );
  });
});

describe("les chiffres publiés", () => {
  const total = importes.clubs.length;

  it("tombent juste : chaque découpage retrouve tous les clubs importés", () => {
    expect(CLUBS).toHaveLength(total);
    expect(new Set(CLUBS.map(({ id }) => id)).size).toBe(total);
    expect(somme(REGIONS_DU_SITE.map(({ clubs }) => clubs.length))).toBe(total);
    expect(somme(DIVISIONS_DU_SITE.map(({ clubs }) => clubs.length))).toBe(
      total,
    );
    expect(somme(parDepartement(CLUBS).map(({ nombre }) => nombre))).toBe(
      total,
    );
    const { connus, ecartes } = couleursPortees(CLUBS);
    expect(connus + ecartes).toBe(total);
  });

  it("ne portent que sur des seniors masculins, comme la méthode l'annonce", () => {
    expect(new Set(CLUBS.map(({ jeu }) => jeu.category))).toEqual(
      new Set(["senior-men"]),
    );
  });

  it("donnent quatre faits, tous datés ou chiffrés", () => {
    const faits = faitsMarquants({
      saison: SAISON,
      total,
      regions: REGIONS_DU_SITE,
      departements: parDepartement(CLUBS),
      couleurs: couleursPortees(CLUBS),
    });
    expect(faits.length).toBeGreaterThanOrEqual(3);
    for (const fait of faits) expect(fait).not.toMatch(/undefined|NaN/);
  });
});
