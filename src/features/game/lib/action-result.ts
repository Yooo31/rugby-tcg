import {
  BoosterQuotaExceededError,
  CosmeticUnavailableError,
  DUPLICATES_PER_BOOSTER,
  InsufficientIngotsError,
  LocalAreaUnavailableError,
  NotEnoughDuplicatesError,
  RewardNotClaimableError,
  UsernameTakenError,
} from "@/domain";

/**
 * Refus prévus d'une action du joueur. En production, Next.js masque le
 * message des erreurs levées par une action serveur : les refus voyagent donc
 * sous forme de code, et redeviennent des erreurs du domaine côté navigateur.
 */
export type GameErrorCode =
  | "booster-quota"
  | "insufficient-ingots"
  | "reward-not-claimable"
  | "cosmetic-unavailable"
  | "username-taken"
  | "area-unavailable"
  | "not-enough-duplicates"
  | "rate-limited"
  | "invalid-request";

export type ActionResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: GameErrorCode };

/** Trop d'actions en peu de temps : le joueur doit patienter un instant. */
export class RateLimitedError extends Error {
  constructor() {
    super("Doucement : réessayez dans quelques secondes.");
    this.name = "RateLimitedError";
  }
}

export class InvalidGameRequestError extends Error {
  constructor() {
    super("Requête invalide.");
    this.name = "InvalidGameRequestError";
  }
}

interface Refusal {
  readonly error: new () => Error;
  /** Ce que lit le joueur, en français et au vouvoiement. */
  readonly message: string;
}

/**
 * Catalogue unique des refus : un refus nouveau s'ajoute ici, et le serveur,
 * le navigateur et les messages le connaissent d'un coup.
 */
const REFUSALS: Record<GameErrorCode, Refusal> = {
  "booster-quota": {
    error: BoosterQuotaExceededError,
    message: "Plus de booster disponible pour le moment.",
  },
  "insufficient-ingots": {
    error: InsufficientIngotsError,
    message: "Pas assez de lingots.",
  },
  "reward-not-claimable": {
    error: RewardNotClaimableError,
    message: "Cette récompense n'est plus disponible.",
  },
  "cosmetic-unavailable": {
    error: CosmeticUnavailableError,
    message: "Ce cosmétique n'est pas disponible.",
  },
  "username-taken": {
    error: UsernameTakenError,
    message: "Ce pseudo est déjà pris. Choisissez-en un autre.",
  },
  "area-unavailable": {
    error: LocalAreaUnavailableError,
    message: "Pas assez de clubs ici pour un booster : choisissez-en un autre.",
  },
  "not-enough-duplicates": {
    error: NotEnoughDuplicatesError,
    message: `Il vous faut ${DUPLICATES_PER_BOOSTER} doublons pour un booster.`,
  },
  "rate-limited": {
    error: RateLimitedError,
    message: "Doucement : réessayez dans quelques secondes.",
  },
  "invalid-request": {
    error: InvalidGameRequestError,
    message: "Cette action n'est pas possible.",
  },
};

const ENTRIES = Object.entries(REFUSALS) as [GameErrorCode, Refusal][];

/** Message pour une panne : rien de ce qu'elle dit ne doit fuiter. */
const FAILURE_MESSAGE = "Une erreur est survenue. Réessayez dans un instant.";

/** Code d'un refus prévu, ou `null` pour une panne (qui doit rester une erreur). */
export function gameErrorCode(error: unknown): GameErrorCode | null {
  return (
    ENTRIES.find(([, { error: kind }]) => error instanceof kind)?.[0] ?? null
  );
}

/** Message affiché au joueur pour l'échec d'une action du jeu. */
export function gameErrorMessage(error: unknown): string {
  const code = gameErrorCode(error);
  return code ? REFUSALS[code].message : FAILURE_MESSAGE;
}

/** Valeur d'un résultat, ou l'erreur du domaine correspondant au refus. */
export function unwrap<T>(result: ActionResult<T>): T {
  if (result.ok) return result.value;
  throw new REFUSALS[result.error].error();
}
