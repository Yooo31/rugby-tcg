import { describe, expect, it } from "vitest";
import { createFrameBudget } from "./frame-budget";

/** Images dessinées toutes les `stepMs`, et ce que le budget en conclut. */
function verdicts(steps: readonly number[]): boolean[] {
  const budget = createFrameBudget();
  let time = 0;
  budget.isTooSlow(time);
  return steps.map((step) => budget.isTooSlow((time += step)));
}

describe("createFrameBudget", () => {
  it("laisse flotter le sachet sur un appareil fluide", () => {
    expect(verdicts(Array<number>(60).fill(16))).not.toContain(true);
  });

  it("laisse flotter le sachet à 30 images par seconde", () => {
    expect(verdicts(Array<number>(60).fill(33))).not.toContain(true);
  });

  it("renonce quand l'appareil peine durablement", () => {
    expect(verdicts(Array<number>(12).fill(250)).at(-1)).toBe(true);
  });

  it("pardonne un à-coup isolé, comme un retour sur l'application", () => {
    const steps = Array<number>(40).fill(16);
    steps[10] = 5000;
    expect(verdicts(steps)).not.toContain(true);
  });

  it("ne revient pas sur sa décision", () => {
    const steps = [
      ...Array<number>(12).fill(250),
      ...Array<number>(40).fill(16),
    ];
    expect(verdicts(steps).at(-1)).toBe(true);
  });
});
