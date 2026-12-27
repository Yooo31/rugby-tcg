import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CLUBS } from "./catalogue";

/** Largeur et hauteur d'un WebP à transparence (en-tête VP8X, à partir de l'octet 24). */
function dimensions(id: string): [number, number] {
  const octets = readFileSync(
    new URL(`../../public/cartes/${id}.webp`, import.meta.url),
  );
  expect(octets.toString("latin1", 12, 16), id).toBe("VP8X");
  return [octets.readUIntLE(24, 3) + 1, octets.readUIntLE(27, 3) + 1];
}

describe("images des cartes", () => {
  it("existent pour chaque club, au format d'une carte", () => {
    const ratees = CLUBS.filter(
      ({ id }) => dimensions(id).join("x") !== "320x448",
    ).map(({ id }) => id);
    expect(ratees).toEqual([]);
  });
});
