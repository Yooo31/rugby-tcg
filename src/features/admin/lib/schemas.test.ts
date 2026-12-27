import { MAX_PROMOTION_PERCENT } from "@/domain";
import { fieldErrors, promotionFormSchema, seasonFormSchema } from "./schemas";

// Correction et cadeau : `admin.test.ts`.

describe("formulaire de saison", () => {
  const form = {
    title: "Saison d'automne",
    startDay: "2026-10-26",
    endDay: "2026-12-20",
  };

  it("couvre des jours entiers à l'heure de Paris, changement d'heure compris", () => {
    // Le 25 octobre 2026, Paris passe de l'heure d'été (UTC+2) à l'heure d'hiver (UTC+1).
    expect(seasonFormSchema.parse(form)).toEqual({
      title: "Saison d'automne",
      startsAt: Date.UTC(2026, 9, 25, 23),
      endsAt: Date.UTC(2026, 11, 20, 23),
    });
  });

  it("signale une date qui n'existe pas sous le premier jour", () => {
    const parsed = seasonFormSchema.safeParse({
      ...form,
      startDay: "2026-02-30",
      endDay: "2026-03-02",
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success)
      expect(fieldErrors(parsed.error)).toEqual({ startDay: "Date invalide." });
  });

  it("refuse une saison à l'envers ou sans titre", () => {
    for (const [invalid, field] of [
      [{ ...form, endDay: "2026-10-25" }, "endDay"],
      [{ ...form, title: "  " }, "title"],
    ] as const) {
      const parsed = seasonFormSchema.safeParse(invalid);
      expect(parsed.success).toBe(false);
      if (!parsed.success)
        expect(fieldErrors(parsed.error)).toHaveProperty(field);
    }
  });
});

describe("formulaire de promotion", () => {
  const form = {
    title: "Soldes d'hiver",
    percentOff: "20",
    startDay: "2027-01-08",
    endDay: "2027-01-10",
  };

  it("lit la réduction et les jours entiers de la promotion", () => {
    expect(promotionFormSchema.parse(form)).toEqual({
      title: "Soldes d'hiver",
      percentOff: 20,
      startsAt: Date.UTC(2027, 0, 7, 23),
      endsAt: Date.UTC(2027, 0, 10, 23),
    });
  });

  it("refuse une fausse réduction : nulle ou au-delà du plafond", () => {
    for (const percentOff of [
      "",
      "0",
      String(MAX_PROMOTION_PERCENT + 1),
      "12.5",
    ])
      expect(
        promotionFormSchema.safeParse({ ...form, percentOff }).success,
        percentOff,
      ).toBe(false);
    expect(
      promotionFormSchema.parse({
        ...form,
        percentOff: String(MAX_PROMOTION_PERCENT),
      }).percentOff,
    ).toBe(MAX_PROMOTION_PERCENT);
  });

  it("refuse un dernier jour impossible, même si son lendemain existe", () => {
    const parsed = promotionFormSchema.safeParse({
      ...form,
      endDay: "2027-01-32",
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success)
      expect(fieldErrors(parsed.error)).toEqual({ endDay: "Date invalide." });
  });
});

describe("erreurs de formulaire", () => {
  it("rattache une erreur sans champ au formulaire entier", () => {
    const parsed = seasonFormSchema.safeParse(null);
    expect(parsed.success).toBe(false);
    if (!parsed.success)
      expect(fieldErrors(parsed.error)).toHaveProperty("form");
  });
});
