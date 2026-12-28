import { describe, expect, it } from "vitest";
import { createFrameBudget } from "./frame-budget";

/** Écart entre deux images, ou `"suspend"` quand la boucle s'arrête puis reprend. */
type Step = number | "suspend";

/** Images dessinées après chaque écart, et ce que le budget en conclut. */
function verdicts(steps: readonly Step[]): boolean[] {
  const budget = createFrameBudget();
  let time = 0;
  budget.isTooSlow(time);
  return steps.map((step) => {
    if (step !== "suspend") return budget.isTooSlow((time += step));
    budget.suspend();
    // L'onglet reste masqué une minute : aucune image entre-temps.
    time += 60_000;
    return budget.isTooSlow(time);
  });
}

/** Numéro de l'image (à partir de 1) où le budget renonce, sinon `null`. */
function cutAt(steps: readonly Step[]): number | null {
  const index = verdicts(steps).indexOf(true);
  return index === -1 ? null : index + 1;
}

const fill = (count: number, step: number) => Array<number>(count).fill(step);

describe("createFrameBudget", () => {
  it("laisse flotter le sachet sur un appareil fluide", () => {
    expect(cutAt(fill(120, 16))).toBeNull();
  });

  it("laisse flotter le sachet à 30 images par seconde", () => {
    expect(cutAt(fill(120, 33))).toBeNull();
  });

  it("supporte des à-coups ordinaires, sous le seuil d'une image interminable", () => {
    const steps = fill(120, 16);
    steps[30] = 200;
    steps[70] = 450;
    expect(cutAt(steps)).toBeNull();
  });

  it("renonce après huit images lentes quand l'appareil peine modérément", () => {
    // Trois images de démarrage, puis il faut huit images pour juger.
    expect(cutAt(fill(20, 250))).toBe(11);
  });

  it("renonce dès la première image interminable sur un appareil très lent", () => {
    // 2 s l'image : trop long même pour une image du démarrage.
    expect(cutAt(fill(10, 2000))).toBe(1);
  });

  it("renonce sur une image interminable même au milieu d'un rythme fluide", () => {
    const steps = fill(40, 16);
    steps[20] = 900;
    expect(cutAt(steps)).toBe(21);
  });

  it("pardonne un démarrage lent (shaders, textures), mesuré sans carte graphique", () => {
    expect(cutAt([790, 760, 700, ...fill(120, 16)])).toBeNull();
  });

  it("pardonne un pic isolé au démarrage", () => {
    expect(cutAt([1400, ...fill(120, 16)])).toBeNull();
  });

  it("renonce sur une image interminable juste après le démarrage", () => {
    expect(cutAt([790, 760, 700, 600, ...fill(10, 16)])).toBe(4);
  });

  it("ne compte pas l'onglet masqué comme une image lente", () => {
    expect(cutAt([...fill(30, 16), "suspend", ...fill(30, 16)])).toBeNull();
  });

  it("pardonne aussi la première image longue après une reprise", () => {
    expect(
      cutAt([...fill(30, 16), "suspend", 1200, ...fill(30, 16)]),
    ).toBeNull();
  });

  it("oublie les images lentes d'avant la reprise", () => {
    // Démarrage, sept images lentes jugées, une pause, puis un rythme fluide.
    expect(cutAt([...fill(10, 250), "suspend", ...fill(30, 16)])).toBeNull();
  });

  it("juge encore un appareil très lent après une reprise", () => {
    expect(cutAt([...fill(10, 16), "suspend", ...fill(5, 2000)])).toBe(12);
  });

  it("ne revient pas sur sa décision", () => {
    const steps = [...fill(12, 250), "suspend" as const, ...fill(40, 16)];
    expect(verdicts(steps).at(-1)).toBe(true);
  });
});
