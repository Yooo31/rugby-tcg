import { cleanSource, sourceOf, withSource } from "./source";

describe("provenance", () => {
  it("ne garde qu'un nom court et simple", () => {
    expect(cleanSource(" TikTok ")).toBe("tiktok");
    expect(cleanSource("as-tournefeuille")).toBe("as-tournefeuille");
    for (const value of ["", "a b", "<script>", "é", "x".repeat(41), null, 3])
      expect(cleanSource(value)).toBeNull();
  });

  it("lit le lien partagé d'abord, puis nos propres liens", () => {
    const read = (query: string) => sourceOf(new URLSearchParams(query));
    expect(read("utm_source=tiktok&via=site")).toBe("tiktok");
    expect(read("via=instagram")).toBe("instagram");
    expect(read("utm_source=%3Cb%3E&via=site")).toBe("site");
    expect(read("")).toBeNull();
  });

  it("suit le visiteur dans l'adresse, à la place de la provenance par défaut", () => {
    expect(
      withSource("https://app.rugby-tcg.fr/inscription?via=site", "tiktok"),
    ).toBe("https://app.rugby-tcg.fr/inscription?via=tiktok");
  });
});
