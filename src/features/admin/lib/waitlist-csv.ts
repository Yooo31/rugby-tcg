interface Entry {
  readonly email: string;
  readonly consentVersion: string;
  readonly createdAt: Date;
  readonly source: string | null;
  /** Nulle : adresse jamais confirmée, à ne pas utiliser. */
  readonly confirmedAt: Date | null;
}

/**
 * Liste des pré-inscrits pour un tableur ou un service d'envoi d'e-mails. Les
 * adresses, validées à la saisie, ne contiennent ni virgule ni guillemet.
 */
export function waitlistCsv(entries: readonly Entry[]): string {
  const rows = entries.map(
    ({ email, consentVersion, createdAt, source, confirmedAt }) =>
      `${email},${createdAt.toISOString()},${consentVersion},${source ?? ""},${confirmedAt?.toISOString() ?? ""}`,
  );
  return [
    "email,accord_le,texte_accepte,provenance,confirmee_le",
    ...rows,
    "",
  ].join("\r\n");
}
