// Plugins de semantic-release, sans types publiés : seul ce que
// `scripts/release/index.ts` en utilise.
declare module "@semantic-release/commit-analyzer" {
  export function analyzeCommits(
    config: object,
    context: object,
  ): Promise<"major" | "minor" | "patch" | null>;
}
declare module "@semantic-release/release-notes-generator" {
  export function generateNotes(
    config: object,
    context: object,
  ): Promise<string>;
}
