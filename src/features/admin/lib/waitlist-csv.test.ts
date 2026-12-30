import { waitlistCsv } from "./waitlist-csv";

describe("export des pré-inscrits", () => {
  it("donne une ligne par adresse, avec la preuve de l'accord", () => {
    const createdAt = new Date("2026-12-28T10:00:00Z");
    expect(
      waitlistCsv([
        {
          email: "lea@test.fr",
          consentVersion: "v1",
          createdAt,
          source: "tiktok",
          confirmedAt: createdAt,
        },
        {
          email: "tom@test.fr",
          consentVersion: "v1",
          createdAt,
          source: null,
          confirmedAt: null,
        },
      ]),
    ).toBe(
      "email,accord_le,texte_accepte,provenance,confirmee_le\r\nlea@test.fr,2026-12-28T10:00:00.000Z,v1,tiktok,2026-12-28T10:00:00.000Z\r\ntom@test.fr,2026-12-28T10:00:00.000Z,v1,,\r\n",
    );
  });
});
