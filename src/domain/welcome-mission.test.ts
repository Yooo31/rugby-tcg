import { RewardNotClaimableError } from "./reward";
import {
  claimWelcomeMission,
  FIRST_BOOSTER_REWARD,
  hasWelcomeToShow,
  NOTIFICATIONS_REWARD,
  welcomeProgress,
  type WelcomeLog,
} from "./welcome-mission";

const fresh = { hasOpenedBooster: false };
const opened = { hasOpenedBooster: true };

const statuses = (log: WelcomeLog, facts = fresh) =>
  welcomeProgress(log, facts).map(({ mission, status, isUnlocked }) => [
    mission.id,
    status,
    isUnlocked,
  ]);

describe("welcomeProgress", () => {
  it("propose les deux missions à un nouveau joueur, la seconde verrouillée", () => {
    expect(statuses({})).toEqual([
      ["first-booster", "locked", true],
      ["notifications", "locked", false],
    ]);
  });

  it("rend la première récupérable dès le premier booster ouvert", () => {
    expect(statuses({}, opened)[0]).toEqual([
      "first-booster",
      "claimable",
      true,
    ]);
  });

  it("ne rend pas les notifications récupérables avant la première mission", () => {
    expect(statuses({ notifications: "completed" }, opened)[1]).toEqual([
      "notifications",
      "locked",
      false,
    ]);
  });

  it("débloque les notifications une fois la première récupérée", () => {
    expect(statuses({ "first-booster": "claimed" }, opened)).toEqual([
      ["first-booster", "claimed", true],
      ["notifications", "locked", true],
    ]);
    expect(
      statuses(
        { "first-booster": "claimed", notifications: "completed" },
        opened,
      )[1],
    ).toEqual(["notifications", "claimable", true]);
  });

  it("retire une mission qui ne s'applique pas au joueur", () => {
    expect(statuses({ "first-booster": "waived" }, opened)).toEqual([
      ["notifications", "locked", true],
    ]);
    expect(
      statuses({ "first-booster": "waived", notifications: "waived" }),
    ).toEqual([]);
  });
});

describe("hasWelcomeToShow", () => {
  it("reste vrai tant qu'une mission n'est pas récupérée", () => {
    expect(hasWelcomeToShow(welcomeProgress({}, fresh))).toBe(true);
    expect(
      hasWelcomeToShow(
        welcomeProgress(
          { "first-booster": "claimed", notifications: "claimed" },
          opened,
        ),
      ),
    ).toBe(false);
    expect(
      hasWelcomeToShow(
        welcomeProgress(
          { "first-booster": "waived", notifications: "waived" },
          opened,
        ),
      ),
    ).toBe(false);
  });
});

describe("claimWelcomeMission", () => {
  it("donne la récompense et note la mission récupérée", () => {
    const first = claimWelcomeMission({}, opened, "first-booster");
    expect(first.reward).toEqual(FIRST_BOOSTER_REWARD);
    expect(first.log).toEqual({ "first-booster": "claimed" });

    const second = claimWelcomeMission(
      { ...first.log, notifications: "completed" },
      opened,
      "notifications",
    );
    expect(second.reward).toEqual(NOTIFICATIONS_REWARD);
    expect(second.log.notifications).toBe("claimed");
  });

  it("refuse une mission pas encore réussie, verrouillée, déjà prise ou retirée", () => {
    expect(() => claimWelcomeMission({}, fresh, "first-booster")).toThrow(
      RewardNotClaimableError,
    );
    expect(() =>
      claimWelcomeMission(
        { notifications: "completed" },
        opened,
        "notifications",
      ),
    ).toThrow(RewardNotClaimableError);
    expect(() =>
      claimWelcomeMission(
        { "first-booster": "claimed" },
        opened,
        "first-booster",
      ),
    ).toThrow(RewardNotClaimableError);
    expect(() =>
      claimWelcomeMission(
        { "first-booster": "waived" },
        opened,
        "first-booster",
      ),
    ).toThrow(RewardNotClaimableError);
  });
});
