import {
  BoosterQuotaExceededError,
  CosmeticUnavailableError,
  InsufficientIngotsError,
  LocalAreaUnavailableError,
  NotEnoughDuplicatesError,
  RewardNotClaimableError,
  UsernameTakenError,
} from "@/domain";
import {
  gameErrorCode,
  gameErrorMessage,
  InvalidGameRequestError,
  RateLimitedError,
  unwrap,
  type GameErrorCode,
} from "./action-result";

const REFUSALS: readonly [Error, GameErrorCode][] = [
  [new BoosterQuotaExceededError(), "booster-quota"],
  [new InsufficientIngotsError(), "insufficient-ingots"],
  [new RewardNotClaimableError(), "reward-not-claimable"],
  [new CosmeticUnavailableError(), "cosmetic-unavailable"],
  [new UsernameTakenError(), "username-taken"],
  [new RateLimitedError(), "rate-limited"],
  [new InvalidGameRequestError(), "invalid-request"],
  [new LocalAreaUnavailableError(), "area-unavailable"],
  [new NotEnoughDuplicatesError(), "not-enough-duplicates"],
];

describe("refus des actions du jeu", () => {
  it.each(REFUSALS)(
    "traduit %s en code, puis en la même erreur",
    (error, code) => {
      expect(gameErrorCode(error)).toBe(code);
      expect(() => unwrap({ ok: false, error: code })).toThrow(
        error.constructor as new () => Error,
      );
    },
  );

  it.each(REFUSALS)("explique %s au joueur", (error) => {
    expect(gameErrorMessage(error)).not.toBe(
      gameErrorMessage(new Error("panne")),
    );
  });

  it("dit au joueur qu'un territoire n'a pas assez de clubs", () => {
    expect(gameErrorMessage(new LocalAreaUnavailableError())).toMatch(/clubs/);
  });

  it("dit au joueur combien de doublons il faut", () => {
    expect(gameErrorMessage(new NotEnoughDuplicatesError())).toMatch(
      /20 doublons/,
    );
  });

  it("reste vague sur une panne", () => {
    expect(gameErrorMessage(new Error("connexion refusée"))).not.toMatch(
      /connexion/,
    );
  });

  it("laisse une panne inattendue rester une erreur", () => {
    expect(gameErrorCode(new Error("base injoignable"))).toBeNull();
  });

  it("rend la valeur d'un succès", () => {
    expect(unwrap({ ok: true, value: 42 })).toBe(42);
  });
});
