/**
 * Calculs purs du processus de release (`.github/workflows/release-candidate.yml`) :
 * prochaine version, tag de la release candidate, titre et description de la
 * PR de mise en production. Les entrées-sorties sont dans `index.mts`.
 */

/** Montée de version décidée par les commits conventionnels, ou `null` : rien à publier. */
type Bump = "major" | "minor" | "patch" | null;

const VERSION = /^(\d+)\.(\d+)\.(\d+)$/;

/** Version suivante, comme semantic-release la calculera sur `main`. */
export function nextVersion(last: string, bump: Bump): string | null {
  const match = VERSION.exec(last);
  if (!match) throw new Error(`Version invalide : ${last}`);
  const [major, minor, patch] = match.slice(1).map(Number);
  switch (bump) {
    case null:
      return null;
    case "major":
      return `${major + 1}.0.0`;
    case "minor":
      return `${major}.${minor + 1}.0`;
    case "patch":
      return `${major}.${minor}.${patch + 1}`;
  }
}

/** Tag de la prochaine RC de `version` : `v0.7.0-rc.1`, puis `-rc.2`… */
export function candidateTag(version: string, tags: readonly string[]): string {
  const prefix = `v${version}-rc.`;
  const numbers = tags
    .filter((tag) => tag.startsWith(prefix))
    .map((tag) => Number(tag.slice(prefix.length)))
    .filter(Number.isInteger);
  return `${prefix}${Math.max(0, ...numbers) + 1}`;
}

/** Titre de la PR `develop` → `main` : le nom du tag de la version. */
export function releaseTitle(version: string): string {
  return `chore(release): v${version}`;
}

/** Dossiers où Prisma range ses migrations : `prisma/migrations/<nom>/migration.sql`. */
const MIGRATIONS_DIR = "prisma/migrations/";

/**
 * Noms des migrations parmi des chemins de fichiers ajoutés (sortie de
 * `git diff --name-only`), triés et sans doublon. Les fichiers posés à la racine
 * du dossier (`migration_lock.toml`) n'en sont pas.
 */
export function migrationNames(paths: readonly string[]): string[] {
  const names = paths
    .filter((path) => path.startsWith(MIGRATIONS_DIR))
    .map((path) => path.slice(MIGRATIONS_DIR.length).split("/"))
    .filter((parts) => parts.length > 1)
    .map(([name = ""]) => name);
  return [...new Set(names)].sort();
}

/** Liste des migrations d'une MEP : le workflow Production les applique avant de déployer. */
function migrationsSection(migrations: readonly string[]): string {
  if (migrations.length === 0) return "Aucune migration de base.";
  const list = migrations.map((name) => `- \`${name}\``).join("\n");
  return `Migrations appliquées avant le déploiement (\`production.yml\`) :

${list}

Chacune doit rester compatible avec le code de la version en ligne (skill
\`db-migration\`).`;
}

export function releaseBody(release: {
  readonly version: string;
  readonly candidate: string;
  /** Adresse du dépôt sur GitHub, sans barre finale. */
  readonly repository: string;
  readonly notes: string;
  readonly migrations: readonly string[];
}): string {
  return `## Mise en production v${release.version}

Release candidate : [${release.candidate}](${release.repository}/releases/tag/${release.candidate}).

Cette PR est fusionnée automatiquement (commit de fusion) dès que toute la CI
passe, tests de bout en bout compris. Une fois la CI de \`main\` verte, le
workflow Production applique les migrations puis déploie sur Vercel ;
semantic-release publie ensuite \`v${release.version}\` avec ces notes.

${migrationsSection(release.migrations)}

${release.notes.trim()}
`;
}
