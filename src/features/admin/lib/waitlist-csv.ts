interface Entry {
  readonly email: string;
  readonly consentVersion: string;
  readonly createdAt: Date;
  readonly source: string | null;
}

/**
 * Liste des pré-inscrits pour un tableur ou un service d'envoi d'e-mails. Les
 * adresses, validées à la saisie, ne contiennent ni virgule ni guillemet.
 */
export function waitlistCsv(entries: readonly Entry[]): string {
  const rows = entries.map(
    ({ email, consentVersion, createdAt, source }) =>
      `${email},${createdAt.toISOString()},${consentVersion},${source ?? ""}`,
  );
  return ["email,accord_le,texte_accepte,provenance", ...rows, ""].join("\r\n");
}
