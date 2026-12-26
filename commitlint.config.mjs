// Valide le format des messages de commit (commits conventionnels, cf. CLAUDE.md).
const config = {
  extends: ["@commitlint/config-conventional"],
  rules: {
    // Une PR fusionnée en squash met sa description dans le corps du commit :
    // listes et liens y dépassent souvent 100 caractères. Seul le titre compte
    // pour semantic-release ; sans ces deux règles, la PR de MEP develop → main
    // échouerait sur le corps d'un squash déjà fusionné.
    "body-max-line-length": [0],
    "footer-max-line-length": [0],
  },
};

export default config;
