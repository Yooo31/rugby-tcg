import {
  isSimulationOn,
  SIMULATION_ENV,
  SimulationForbiddenError,
} from "./simulation";

describe("isSimulationOn", () => {
  it("est éteint par défaut", () => {
    expect(isSimulationOn({ NODE_ENV: "development" })).toBe(false);
    expect(isSimulationOn({ NODE_ENV: "production" })).toBe(false);
    expect(isSimulationOn({ [SIMULATION_ENV]: "", VERCEL: "1" })).toBe(false);
  });

  it("s'allume sous next dev, hors de Vercel", () => {
    expect(
      isSimulationOn({ NODE_ENV: "development", [SIMULATION_ENV]: "1" }),
    ).toBe(true);
    expect(isSimulationOn({ NODE_ENV: "test", [SIMULATION_ENV]: "1" })).toBe(
      true,
    );
    expect(
      isSimulationOn({ NODE_ENV: "development", [SIMULATION_ENV]: "0" }),
    ).toBe(false);
  });

  it("refuse la production : build, démarrage et serveur en ligne", () => {
    expect(() =>
      isSimulationOn({ NODE_ENV: "production", [SIMULATION_ENV]: "1" }),
    ).toThrow(SimulationForbiddenError);
    // Même une valeur qui l'éteindrait : la variable n'a rien à faire là.
    expect(() =>
      isSimulationOn({ NODE_ENV: "production", [SIMULATION_ENV]: "0" }),
    ).toThrow(/en production/);
  });

  it("refuse Vercel, même hors production", () => {
    for (const vercel of [{ VERCEL: "1" }, { VERCEL_ENV: "preview" }]) {
      expect(() =>
        isSimulationOn({
          NODE_ENV: "development",
          [SIMULATION_ENV]: "1",
          ...vercel,
        }),
      ).toThrow(/sur Vercel/);
    }
  });
});
