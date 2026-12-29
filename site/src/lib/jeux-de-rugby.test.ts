import { expect, it } from "vitest";
import { JEUX_DE_RUGBY } from "./jeux-de-rugby";

it("donne à chaque jeu des sources sûres et datées", () => {
  for (const { sources } of JEUX_DE_RUGBY)
    for (const { url, consulteLe } of sources) {
      expect(url).toMatch(/^https:\/\//);
      expect(consulteLe).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Date.parse(consulteLe)).toBeLessThanOrEqual(Date.now());
    }
});

it("range les jeux par ordre alphabétique, sans classement", () => {
  const noms = JEUX_DE_RUGBY.map(({ nom }) => nom);
  expect(noms).toEqual(noms.toSorted((a, b) => a.localeCompare(b, "fr")));
});
