import { describe, expect, it } from "vitest";
import { createSeededRng } from "@/lib/rng";
import { club } from "./essai";
import { creerQuiz, QUESTIONS } from "./quiz";

const COULEURS = ["rouge", "bleu", "vert", "jaune", "noir"];
const clubs = Array.from({ length: 60 }, (_, i) =>
  club(`club-${i}`, {
    rang: (i % 7) + 1,
    couleurs: [COULEURS[i % 5] as string, "blanc"],
    neutre: i === 1,
  }),
);

describe("creerQuiz", () => {
  const quiz = creerQuiz(clubs, "pro", createSeededRng(7));
  it("pose dix questions différentes, du bon niveau", () => {
    expect(quiz).toHaveLength(QUESTIONS);
    expect(new Set(quiz.map((q) => q.reponse.id)).size).toBe(QUESTIONS);
    expect(quiz.flatMap((q) => q.choix).every((c) => c.rang <= 2)).toBe(true);
  });
  it("propose quatre clubs, dont la réponse, et une seule réponse possible", () => {
    for (const { reponse, choix } of quiz) {
      expect(new Set(choix.map((c) => c.id)).size).toBe(4);
      expect(choix).toContain(reponse);
      const jumeaux = choix.filter(
        (c) => c.couleurs.join() === reponse.couleurs.join(),
      );
      expect(jumeaux).toEqual([reponse]);
    }
  });
  it("propose des clubs de même division, que les étoiles ne départagent pas", () => {
    for (const { reponse, choix } of quiz)
      expect(choix.every((c) => c.rang === reponse.rang)).toBe(true);
  });
  it("n'interroge jamais sur un blason gris", () => {
    expect(quiz.flatMap((q) => q.choix).some((c) => c.neutre)).toBe(false);
  });
});
