import { describe, expect, it } from "vitest";
import { ALTERNATIVES, CRITERES, RUGBY_TCG } from "./comparaison";

describe("comparaison", () => {
  it("rattache chaque information à une source qui existe", () => {
    for (const { faits, convientMieux, sources } of ALTERNATIVES)
      for (const fait of [...Object.values(faits), convientMieux])
        for (const rang of fait.sources) expect(sources[rang]).toBeDefined();
  });
  it("date chaque source, sans date à venir", () => {
    for (const { sources } of ALTERNATIVES)
      for (const { url, consulteLe } of sources) {
        expect(url).toMatch(/^https:\/\//);
        expect(consulteLe).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(Date.parse(consulteLe)).toBeLessThanOrEqual(Date.now());
      }
  });
  it("lit notre colonne dans les règles du jeu", () => {
    for (const { id } of CRITERES) expect(RUGBY_TCG[id]).not.toBe("");
    expect(RUGBY_TCG.prix.replace(/\s/g, " ")).toContain("1,99 € à 49,99 €");
    expect(RUGBY_TCG.obtention).toContain("5 cartes toutes les 4 heures");
    expect(RUGBY_TCG.echange).toContain("20 doublons");
  });
});
