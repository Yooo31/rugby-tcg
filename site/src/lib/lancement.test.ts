import { describe, expect, it } from "vitest";
import { lancement } from "./lancement";

const midi = new Date("2027-02-06T12:00:00+01:00");

describe("lancement", () => {
  it("n'annonce rien sans date", () => {
    expect(lancement(undefined, midi).etat).toBe("sans-date");
    expect(lancement("", midi).etat).toBe("sans-date");
  });
  it("annonce la date, puis ouvre à l'heure dite", () => {
    const date = "2027-02-06T18:00:00+01:00";
    expect(lancement(date, midi).etat).toBe("annonce");
    expect(lancement(date, new Date(date)).etat).toBe("ouvert");
  });
  it("refuse une date illisible plutôt que de publier un site faux", () => {
    expect(() => lancement("bientôt", midi)).toThrow(/LAUNCH_AT/);
  });
});
