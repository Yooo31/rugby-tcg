/**
 * Calculs purs du processus de release (`.github/workflows/release-candidate.yml`) :
 * prochaine version, tag de la release candidate, titre et description de la
 * PR de mise en production. Les entrées-sorties sont dans `index.ts`.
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

export function releaseBody(release: {
  readonly version: string;
  readonly candidate: string;
  readonly candidateUrl: string;
  readonly notes: string;
}): string {
  return `## Mise en production v${release.version}

Release candidate : [${release.candidate}](${release.candidateUrl}).

Cette PR est fusionnée automatiquement (commit de fusion) dès que toute la CI
passe, tests de bout en bout compris. Vercel déploie alors \`main\`, et
semantic-release publie \`v${release.version}\` avec ces notes.

${release.notes.trim()}
`;
}
