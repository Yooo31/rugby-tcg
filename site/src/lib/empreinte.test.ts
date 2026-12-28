import { afterEach, describe, expect, it, vi } from "vitest";
import suivi from "@/data/catalog/updated.json";
import { toDayKey } from "@/lib/dates";
import { CLUBS, type ClubDuSite } from "./catalogue";
import { dateDeLaPage, DONNEES_DU, enFrancais } from "./donnees";
import { empreinte } from "./empreinte";

const aujourdhui = toDayKey(new Date());

/** Le catalogue, avec un premier club modifié. */
const avec = (jeu: Partial<ClubDuSite["jeu"]>): readonly ClubDuSite[] =>
  CLUBS.map((club, i) =>
    i === 0 ? { ...club, jeu: { ...club.jeu, ...jeu } } : club,
  );

describe("la date des données", () => {
  it("a suivi le dernier changement des données", () => {
    const attendu = {
      date: aujourdhui,
      fingerprint: empreinte(aujourdhui, CLUBS),
    };
    expect(
      suivi.fingerprint,
      `Les données de l'annuaire ont changé, pas leur date. Mettez ceci dans src/data/catalog/updated.json :\n${JSON.stringify(attendu, null, 2)}\n`,
    ).toBe(empreinte(suivi.date, CLUBS));
  });

  it("est un vrai jour, pas encore à venir", () => {
    expect(new Date(DONNEES_DU).toISOString().slice(0, 10)).toBe(DONNEES_DU);
    expect(DONNEES_DU <= aujourdhui).toBe(true);
  });
});

describe("empreinte", () => {
  const reference = empreinte("2030-01-01", CLUBS);

  it("change avec un club, la saison ou la date", () => {
    for (const autre of [
      empreinte("2030-01-01", avec({ name: "Autre nom" })),
      empreinte(
        "2030-01-01",
        CLUBS.map((c, i) => (i === 0 ? { ...c, division: "Fédérale 3" } : c)),
      ),
      empreinte("2030-01-01", CLUBS.slice(1)),
      empreinte("2030-01-01", CLUBS, "2030-2031"),
      empreinte("2030-01-02", CLUBS),
    ])
      expect(autre).not.toBe(reference);
  });

  it("ignore l'ordre des clubs et leurs résultats, que le site ne montre pas", () => {
    expect(empreinte("2030-01-01", CLUBS.toReversed())).toBe(reference);
    expect(empreinte("2030-01-01", avec({ recentResults: [] }))).toBe(
      reference,
    );
  });
});

describe("dates affichées", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.resetModules();
  });

  it("date l'annuaire et les chiffres, et eux seuls", () => {
    for (const page of ["/clubs/", "/clubs/chiffres/", "/clubs/region/corse/"])
      expect(dateDeLaPage(page)).toBe(DONNEES_DU);
    for (const page of ["/", "/jouer/quiz-blasons-rugby/", "/questions/"])
      expect(dateDeLaPage(page)).toBeUndefined();
  });

  it("ne bouge pas quand on reconstruit un autre jour", async () => {
    vi.useFakeTimers({ now: new Date("2031-05-04T12:00:00Z") });
    vi.resetModules();
    const plusTard = await import("./donnees");
    expect(plusTard.dateDeLaPage("/clubs/")).toBe(DONNEES_DU);
  });

  it("s'écrit en français", () => {
    expect(enFrancais("2030-01-31")).toBe("31 janvier 2030");
  });
});
