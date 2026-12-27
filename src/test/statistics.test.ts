import {
  chiSquare,
  chiSquareCritical,
  degreesOfFreedom,
  proportionZ,
  tally,
  uniform,
} from "./statistics";

// Les tests de tirage reposent sur ces seuils : ils se vérifient sur des
// valeurs de référence des tables du χ² (risque 0,1 %).
describe("outils statistiques des tests de tirage", () => {
  it.each([
    [1, 10.828],
    [3, 16.266],
    [10, 29.588],
    [50, 86.661],
    [200, 267.541],
  ])("seuil du χ² à %i degrés : %f à 1 % près", (degrees, reference) => {
    expect(Math.abs(chiSquareCritical(degrees) / reference - 1)).toBeLessThan(
      0.01,
    );
  });

  it("mesure l'écart d'un tirage à ses probabilités", () => {
    const odds = { pile: 0.5, face: 0.5 };
    expect(chiSquare(tally(["pile", "face"]), odds)).toBe(0);
    // 60 piles et 40 faces pour 50 attendus de chaque : (10² + 10²) / 50.
    const skewed = new Map([
      ["pile", 60],
      ["face", 40],
    ]);
    expect(chiSquare(skewed, odds)).toBeCloseTo(4);
    expect(chiSquare(new Map([["tranche", 1]]), odds)).toBe(Infinity);
    expect(degreesOfFreedom({ ...odds, tranche: 0 })).toBe(1);
  });

  it("mesure l'écart d'une proportion", () => {
    expect(proportionZ(50, 100, 0.5)).toBe(0);
    expect(proportionZ(60, 100, 0.5)).toBeCloseTo(2);
  });

  it("donne la même chance à chaque issue", () => {
    expect(uniform(["a", "b", "c", "d"])).toEqual({
      a: 0.25,
      b: 0.25,
      c: 0.25,
      d: 0.25,
    });
  });
});
