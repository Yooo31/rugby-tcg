import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Les modèles vivent chez Supabase : une faute dans le lien ne se verrait qu'à
 * la première inscription. `type` et `token_hash` sont lus par /auth/confirm.
 */
describe("modèles des e-mails de compte", () => {
  it.each([
    ["confirmation", "signup"],
    ["recovery", "recovery"],
  ])("%s : bouton et adresse à copier mènent au jeu", (file, type) => {
    const html = readFileSync(`supabase/templates/${file}.html`, "utf8");
    const links = [...html.matchAll(/href="([^"]+)"/g)].map(([, href]) =>
      href?.replaceAll("&amp;", "&"),
    );
    const expected = `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=${type}`;
    expect(links).toEqual([expected, expected]);
    // Une balise coupée par un retour à la ligne partirait telle quelle.
    expect(html).not.toMatch(/\{\{[^}]*\n/);
  });
});
