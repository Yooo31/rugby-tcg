import { gainText } from "./reward";

describe("gainText", () => {
  it.each([
    [{ ingots: 30, boosters: 0 }, "+30 lingots"],
    [{ ingots: 0, boosters: 1 }, "+1 booster"],
    [{ ingots: 1, boosters: 2 }, "+1 lingot et 2 boosters"],
  ])("énonce %o", (reward, text) => {
    expect(gainText(reward)).toBe(text);
  });
});
