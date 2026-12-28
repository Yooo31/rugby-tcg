import { describe, expect, it } from "vitest";
import doc from "../../../docs/site.md?raw";
import { CONTACT } from "./contact";
import {
  DESCRIPTION_LONGUE,
  NOM,
  organisation,
  PHRASE,
  PUBLIE_PAR,
} from "./identite";

/** La plus courte des bios visées, celle de TikTok. */
const BIO_MAX = 80;

describe("identité", () => {
  it("est recopiée mot pour mot dans la fiche de référence", () => {
    for (const texte of [NOM, PHRASE, DESCRIPTION_LONGUE, CONTACT])
      expect(doc).toContain(`: ${texte}\n`);
  });
  it("a une phrase qui tient dans une bio", () => {
    expect(PHRASE.length).toBeLessThanOrEqual(BIO_MAX);
  });
  it("relie l'organisation à ce qu'elle publie", () => {
    expect(organisation()["@id"]).toBe(PUBLIE_PAR["@id"]);
  });
  it("ne déclare les comptes officiels que s'il y en a", () => {
    expect(organisation([])).not.toHaveProperty("sameAs");
    const comptes = ["https://exemple.fr/profil"];
    expect(organisation(comptes)).toHaveProperty("sameAs", comptes);
  });
});
