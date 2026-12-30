import { LAUNCH_AT, launchDayLabel } from "./launch";

it("écrit le jour de la sortie à l'heure de Paris", () => {
  expect(launchDayLabel(new Date(LAUNCH_AT))).toBe("1er février 2027");
});
