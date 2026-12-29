import { cleanText, requestFormSchema, waitlistFormSchema } from "./schemas";

const errorOn = (result: { error?: { issues: { path: PropertyKey[] }[] } }) =>
  result.error?.issues.map(({ path }) => path[0]);

const CLUB = {
  kind: "club",
  organisation: "AS Tournefeuille",
  name: "Léa Martin",
  role: "Présidente",
  topic: "logo",
  email: "lea@club.fr",
};
const PARTNER = {
  kind: "partner",
  organisation: "Maillots & Co",
  name: "Paul",
  email: "paul@marque.fr",
  message: "Bonjour",
};

describe("pré-inscription", () => {
  it("range l'adresse en minuscules, sans espaces", () => {
    expect(
      waitlistFormSchema.parse({ email: "  Lea@Test.FR ", consent: "on" })
        .email,
    ).toBe("lea@test.fr");
  });

  it("refuse une adresse qui casserait l'export CSV ou un tableur", () => {
    for (const email of ['a"b@test.fr', '"a,b"@test.fr', "=1+1@test.fr"])
      expect(
        errorOn(waitlistFormSchema.safeParse({ email, consent: "on" })),
      ).toEqual(["email"]);
  });

  it("exige une adresse valide et l'accord", () => {
    expect(errorOn(waitlistFormSchema.safeParse({}))).toEqual([
      "email",
      "consent",
    ]);
    expect(
      errorOn(waitlistFormSchema.safeParse({ email: "lea@", consent: "on" })),
    ).toEqual(["email"]);
    expect(
      errorOn(
        waitlistFormSchema.safeParse({
          email: `${"a".repeat(250)}@test.fr`,
          consent: "on",
        }),
      ),
    ).toContain("email");
  });
});

describe("nettoyage de la saisie", () => {
  it("retire les caractères de contrôle et invisibles", () => {
    expect(cleanText("L\u0000é\u001ba\u202e\u200b")).toBe("Léa");
    expect(cleanText("un\r\ndeux 👩‍🚀")).toBe("un\ndeux 👩‍🚀");
  });
});

describe("demandes", () => {
  it("accepte un partenaire, avec un message", () => {
    expect(requestFormSchema.safeParse(PARTNER).success).toBe(true);
    expect(
      errorOn(requestFormSchema.safeParse({ ...PARTNER, message: "  " })),
    ).toEqual(["message"]);
  });

  it("n'exige un message d'un club que s'il ne s'agit pas de son logo", () => {
    expect(requestFormSchema.safeParse(CLUB).success).toBe(true);
    expect(
      errorOn(requestFormSchema.safeParse({ ...CLUB, topic: "correction" })),
    ).toEqual(["message"]);
  });

  it("refuse un sujet inconnu, un champ vide ou trop long", () => {
    expect(
      errorOn(
        requestFormSchema.safeParse({
          ...CLUB,
          topic: "x",
          role: " ",
          name: "a".repeat(121),
        }),
      )?.toSorted(),
    ).toEqual(["name", "role", "topic"]);
    expect(requestFormSchema.safeParse({ kind: "autre" }).success).toBe(false);
  });
});
