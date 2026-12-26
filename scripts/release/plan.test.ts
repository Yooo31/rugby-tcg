import {
  candidateTag,
  migrationNames,
  nextVersion,
  releaseBody,
  releaseTitle,
} from "./plan";

describe("plan de release", () => {
  it.each([
    ["0.6.0", "minor", "0.7.0"],
    ["0.6.3", "patch", "0.6.4"],
    ["0.6.3", "major", "1.0.0"],
    ["1.2.3", "minor", "1.3.0"],
  ] as const)("de %s, une montée %s donne %s", (last, bump, next) => {
    expect(nextVersion(last, bump)).toBe(next);
  });

  it("ne publie rien sans commit qui le justifie", () => {
    expect(nextVersion("0.6.0", null)).toBeNull();
  });

  it("refuse une dernière version mal formée", () => {
    expect(() => nextVersion("v0.6", "minor")).toThrow(/0\.6/);
  });

  it("numérote les RC d'une même version à la suite", () => {
    expect(candidateTag("0.7.0", [])).toBe("v0.7.0-rc.1");
    expect(
      candidateTag("0.7.0", [
        "v0.6.0",
        "v0.7.0-rc.1",
        "v0.7.0-rc.2",
        "v0.8.0-rc.5",
      ]),
    ).toBe("v0.7.0-rc.3");
  });

  it("titre la PR du nom du tag de la version", () => {
    expect(releaseTitle("0.7.0")).toBe("chore(release): v0.7.0");
  });

  it("met les notes, la RC et le déroulé dans la description", () => {
    const body = releaseBody({
      version: "0.7.0",
      candidate: "v0.7.0-rc.2",
      repository: "https://github.com/o/r",
      notes: "### Nouveautés\n\n* booster départemental",
      migrations: [],
    });
    expect(body).toContain(
      "[v0.7.0-rc.2](https://github.com/o/r/releases/tag/v0.7.0-rc.2)",
    );
    expect(body).toContain("booster départemental");
    expect(body).toContain("fusionnée automatiquement");
    expect(body).toContain("Aucune migration de base.");
  });

  it("liste les migrations que la MEP appliquera avant de déployer", () => {
    const body = releaseBody({
      version: "0.7.0",
      candidate: "v0.7.0-rc.1",
      repository: "https://github.com/o/r",
      notes: "",
      migrations: ["20261225000000_department_boosters"],
    });
    expect(body).toContain("- `20261225000000_department_boosters`");
    expect(body).toContain("compatible avec le code de la version en ligne");
    expect(body).not.toContain("Aucune migration");
  });

  it("ne garde des chemins ajoutés que les dossiers de migration", () => {
    expect(
      migrationNames([
        "prisma/migrations/20261225000000_department_boosters/migration.sql",
        "prisma/migrations/20261101000000_seasons/migration.sql",
        "prisma/migrations/20261101000000_seasons/notes.md",
        "prisma/migrations/migration_lock.toml",
        "prisma/schema.prisma",
        "",
      ]),
    ).toEqual(["20261101000000_seasons", "20261225000000_department_boosters"]);
  });
});
