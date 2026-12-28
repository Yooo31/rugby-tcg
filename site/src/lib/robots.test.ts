import { describe, expect, it } from "vitest";
import { robotsTxt } from "./robots";

describe("robotsTxt", () => {
  const lignes = robotsTxt(new URL("https://rugby-tcg.fr")).split("\n");

  it("ouvre le site à la recherche de ChatGPT, Bing et Google, et aux autres", () => {
    const allow = lignes.indexOf("Allow: /");
    for (const robot of ["OAI-SearchBot", "Bingbot", "Googlebot", "*"]) {
      const rang = lignes.indexOf(`User-agent: ${robot}`);
      expect(rang, robot).toBeGreaterThanOrEqual(0);
      expect(rang, robot).toBeLessThan(allow);
    }
    // Une ligne vide couperait le groupe : les robots nommés perdraient leur règle.
    expect(lignes.slice(0, allow)).not.toContain("");
    expect(lignes.join("\n")).not.toContain("Disallow");
  });

  it("donne l'adresse complète du plan du site", () => {
    expect(lignes).toContain("Sitemap: https://rugby-tcg.fr/sitemap-index.xml");
  });
});
