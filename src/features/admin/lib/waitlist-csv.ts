interface Entry {
  readonly email: string;
  readonly consentVersion: string;
  readonly createdAt: Date;
}

/**
 * Liste des pré-inscrits pour un tableur ou un service d'envoi d'e-mails. Les
 * adresses, validées à la saisie, ne contiennent ni virgule ni guillemet.
 */
export function waitlistCsv(entries: readonly Entry[]): string {
  const rows = entries.map(
    ({ email, consentVersion, createdAt }) =>
      `${email},${createdAt.toISOString()},${consentVersion}`,
  );
  return ["email,accord_le,texte_accepte", ...rows, ""].join("\r\n");
}
