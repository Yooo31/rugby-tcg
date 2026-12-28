import { describe, expect, it } from "vitest";
import { THEMES } from "./questions";

/** Au-delà, la réponse mérite sa propre page. */
const REPONSE_MAX = 300;
const questions = THEMES.flatMap((theme) => theme.questions);
const reponse = (debut: string) =>
  questions.find(({ q }) => q.startsWith(debut))?.r;

describe("questions fréquentes", () => {
  it("ne posent jamais deux fois la même question", () => {
    expect(new Set(questions.map(({ q }) => q)).size).toBe(questions.length);
  });

  it("restent courtes", () => {
    const longues = questions.filter(({ r }) => r.length > REPONSE_MAX);
    expect(longues).toEqual([]);
  });

  it("publient les probabilités du jeu en pourcentages entiers", () => {
    expect(reponse("Quelles sont les chances")).toContain(
      "1 % de chances d’être légendaire, 7 % épique, 22 % rare et 70 % commune",
    );
  });

  it("annoncent le rythme et la réserve des boosters gratuits", () => {
    expect(reponse("Comment obtenir des boosters")).toMatch(
      /toutes les 4 heures, et vous pouvez en garder 3 en réserve/,
    );
  });
});
