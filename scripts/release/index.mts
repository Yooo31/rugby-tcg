/**
 * Prépare une mise en production : lit les commits de `develop` depuis la
 * dernière version publiée sur `main`, en déduit la prochaine version et ses
 * notes avec les mêmes plugins et réglages que semantic-release
 * (`.releaserc.json`), puis écrit le résultat pour le workflow
 * `release-candidate.yml` (`$GITHUB_OUTPUT`, notes dans un fichier).
 *
 * Usage : `pnpm release:plan [base] [head]` (par défaut `origin/main` et
 * `origin/develop`). Rien n'est écrit dans git ni sur GitHub.
 */
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { analyzeCommits } from "@semantic-release/commit-analyzer";
import { generateNotes } from "@semantic-release/release-notes-generator";
import { candidateTag, nextVersion, releaseBody, releaseTitle } from "./plan";

const [base = "origin/main", head = "origin/develop"] = process.argv.slice(2);

const git = (...args: string[]) =>
  execFileSync("git", args, { encoding: "utf8" }).trim();

// Dernière version finale atteignable depuis `main` (les RC sont exclues).
const lastTag = git(
  "describe",
  "--tags",
  "--abbrev=0",
  "--match",
  "v[0-9]*.[0-9]*.[0-9]*",
  "--exclude",
  "*-*",
  base,
);
const lastVersion = lastTag.slice(1);

// Commits que la fusion apporterait à `main`, avec leur message complet.
const SEPARATOR = "\u001e";
const commits = git(
  "log",
  `--format=%H%n%cI%n%B${SEPARATOR}`,
  `${lastTag}..${head}`,
)
  .split(SEPARATOR)
  .map((entry) => entry.trim())
  .filter(Boolean)
  .map((entry) => {
    const [hash = "", committerDate = "", ...message] = entry.split("\n");
    return { hash, committerDate, message: message.join("\n") };
  });

type PluginEntry = string | [string, Record<string, unknown>];
const config = JSON.parse(readFileSync(".releaserc.json", "utf8")) as {
  readonly plugins: readonly PluginEntry[];
};
const pluginConfig = (name: string) => {
  const entry = config.plugins.find((plugin) =>
    (typeof plugin === "string" ? plugin : plugin[0]).includes(name),
  );
  return typeof entry === "object" ? entry[1] : {};
};

const logger = { log: () => undefined, error: console.error };
const repositoryUrl = git("remote", "get-url", "origin");
const context = {
  commits,
  logger,
  cwd: process.cwd(),
  options: { repositoryUrl },
};

async function main(): Promise<void> {
  const bump = await analyzeCommits(pluginConfig("commit-analyzer"), context);
  const version = nextVersion(lastVersion, bump);
  const output = process.env["GITHUB_OUTPUT"];
  const write = (key: string, value: string) => {
    if (output) appendFileSync(output, `${key}=${value}\n`);
    console.log(`${key}=${value}`);
  };

  if (!version) {
    write("release", "false");
    console.log(
      `Rien à publier depuis ${lastTag} (${commits.length} commits).`,
    );
  } else {
    const notes = await generateNotes(pluginConfig("release-notes-generator"), {
      ...context,
      lastRelease: { gitTag: lastTag, version: lastVersion },
      nextRelease: { gitTag: `v${version}`, version },
    });
    const candidate = candidateTag(version, git("tag", "--list").split("\n"));
    const repository = process.env["GITHUB_REPOSITORY"]
      ? `${process.env["GITHUB_SERVER_URL"] ?? "https://github.com"}/${process.env["GITHUB_REPOSITORY"]}`
      : repositoryUrl
          .replace(/^git@([^:]+):/, "https://$1/")
          .replace(/\.git$/, "");
    const candidateUrl = `${repository}/releases/tag/${candidate}`;
    // Dossiers de migration ajoutés depuis la dernière version.
    const migrations = [
      ...new Set(
        git(
          "diff",
          "--name-only",
          "--diff-filter=A",
          `${lastTag}..${head}`,
          "--",
          "prisma/migrations",
        )
          .split("\n")
          .map((path) => path.split("/")[2])
          .filter((name): name is string => Boolean(name)),
      ),
    ].sort();
    writeFileSync("release-notes.md", notes);
    writeFileSync(
      "release-body.md",
      releaseBody({ version, candidate, candidateUrl, notes, migrations }),
    );
    write("release", "true");
    write("version", version);
    write("candidate", candidate);
    write("title", releaseTitle(version));
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
