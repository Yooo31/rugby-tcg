import { isSiteOrigin } from "./origins";

describe("origine d'un formulaire", () => {
  it("n'accepte que le site public et les adresses ajoutées", () => {
    expect(isSiteOrigin("https://rugby-tcg.fr", undefined)).toBe(true);
    expect(isSiteOrigin("https://rugby-tcg.fr.pirate.com", undefined)).toBe(
      false,
    );
    expect(isSiteOrigin("http://localhost:4130", undefined)).toBe(false);
    expect(
      isSiteOrigin("http://localhost:4130", "a, http://localhost:4130"),
    ).toBe(true);
    expect(isSiteOrigin(null, "")).toBe(false);
    expect(isSiteOrigin("", "")).toBe(false);
  });
});
