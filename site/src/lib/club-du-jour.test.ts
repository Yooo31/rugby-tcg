import { describe, expect, it } from "vitest";
import {
  clubDuJour,
  comparer,
  indiceDuJour,
  numeroDuJour,
  textePartage,
} from "./club-du-jour";
import { club } from "./essai";

const clubs = Array.from({ length: 70 }, (_, i) =>
  club(`club-${i}`, { rang: (i % 7) + 1 }),
);

describe("numeroDuJour", () => {
  it("change à minuit, heure de Paris", () => {
    expect(numeroDuJour(new Date("2026-12-27T22:59:00Z"))).toBe(1);
    expect(numeroDuJour(new Date("2026-12-27T23:00:00Z"))).toBe(2);
  });
});

describe("clubDuJour", () => {
  it("donne le même club à tout le monde, quel que soit l'ordre du catalogue", () => {
    expect(clubDuJour([...clubs].reverse(), 12)).toEqual(clubDuJour(clubs, 12));
  });
  it("laisse gagner souvent : quatre jours sur sept en Top 14 ou Pro D2, le samedi en Fédérale", () => {
    const semaine = Array.from({ length: 7 }, (_, i) =>
      clubDuJour(clubs, i + 1),
    );
    expect(semaine.filter((c) => c.rang <= 2)).toHaveLength(4);
    expect(semaine[6]?.rang).toBeGreaterThan(5);
    expect(indiceDuJour(7)).toContain("samedi");
  });
  it("ne répète aucun club avant d'avoir fait le tour de ses divisions", () => {
    // 20 clubs en Top 14 et Pro D2, quatre par semaine : cinq semaines sans doublon.
    const pros = Array.from({ length: 35 }, (_, i) => clubDuJour(clubs, i + 1))
      .filter((c) => c.rang <= 2)
      .map((c) => c.id);
    expect(pros).toHaveLength(20);
    expect(new Set(pros).size).toBe(20);
  });
  it("écarte les clubs aux couleurs inconnues", () => {
    const gris = clubs.map((c) => ({ ...c, neutre: c.id !== "club-0" }));
    expect(clubDuJour(gris, 1).id).toBe("club-0");
  });
});

describe("comparer", () => {
  const cible = club("cible", { rang: 5, couleurs: ["bleu", "blanc"] });
  it("dit si le club cherché joue plus haut ou plus bas", () => {
    expect(comparer(club("x", { rang: 7 }), cible).division).toBe("plus-haut");
    expect(comparer(club("x", { rang: 1 }), cible).division).toBe("plus-bas");
    expect(comparer(club("x", { rang: 5 }), cible).division).toBe("egal");
  });
  it("compare les couleurs sans tenir compte de leur ordre", () => {
    const avec = (...couleurs: string[]) =>
      comparer(club("x", { couleurs }), cible).couleurs;
    expect(avec("blanc", "bleu")).toBe("toutes");
    expect(avec("bleu", "rouge")).toBe("une-partie");
    expect(avec("bleu", "blanc", "or")).toBe("une-partie");
    expect(avec("noir")).toBe("aucune");
  });
});

describe("textePartage", () => {
  it("montre le score sans nommer le club", () => {
    const cible = club("cible");
    const texte = textePartage(
      3,
      [comparer(club("x", { rang: 4 }), cible), comparer(cible, cible)],
      "https://rugby-tcg.fr/jouer/club-du-jour/",
    );
    expect(texte).toContain("n° 3 : 2/8");
    expect(texte).toContain("⬜🟩🟩🟩\n🟩🟩🟩🟩");
    expect(texte).not.toContain("cible");
  });
});
