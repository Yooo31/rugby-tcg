import { RewardNotClaimableError } from "./reward";
import {
  claimWelcomeMission,
  completeInstallMission,
  dailySlotMission,
  FIRST_BOOSTER_REWARD,
  INSTALL_REWARD,
  NOTIFICATIONS_REWARD,
  proposeWelcomeMission,
  welcomeProgress,
  welcomeSection,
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

describe("missions proposées sur téléphone", () => {
  it("attendent le premier booster, puis se proposent dans l'ordre", () => {
    expect(proposeWelcomeMission({}, fresh, "install")).toEqual({});
    expect(proposeWelcomeMission({}, opened, "notifications")).toEqual({});
    const proposed = proposeWelcomeMission({}, opened, "install");
    expect(proposed).toEqual({ install: "proposed" });
    expect(proposeWelcomeMission(proposed, opened, "notifications")).toEqual(
      proposed,
    );
    expect(
      proposeWelcomeMission({ install: "completed" }, opened, "notifications"),
    ).toEqual({ install: "completed", notifications: "proposed" });
  });

  it("ne reproposent jamais ce qui est déjà noté", () => {
    for (const mark of ["waived", "completed", "claimed"] as const)
      expect(
        proposeWelcomeMission({ install: mark }, opened, "install"),
      ).toEqual({ install: mark });
  });

  it("prennent une seule place à la fois, rendue une fois réussies", () => {
    expect(dailySlotMission({})).toBeNull();
    expect(dailySlotMission({ install: "proposed" })).toBe("install");
    expect(
      dailySlotMission({ install: "completed", notifications: "proposed" }),
    ).toBe("notifications");
    expect(
      dailySlotMission({ install: "claimed", notifications: "completed" }),
    ).toBeNull();
    const taking = welcomeProgress({ install: "proposed" }, opened).filter(
      ({ takesDailySlot }) => takesDailySlot,
    );
    expect(taking.map(({ mission }) => mission.id)).toEqual(["install"]);
  });

  it("réussissent l'installation à la première ouverture depuis l'icône", () => {
    expect(completeInstallMission({})).toEqual({ install: "completed" });
    expect(completeInstallMission({ install: "proposed" })).toEqual({
      install: "completed",
    });
    for (const mark of ["waived", "claimed"] as const)
      expect(completeInstallMission({ install: mark })).toEqual({
        install: mark,
      });
    const { log, reward } = claimWelcomeMission(
      { install: "completed" },
      opened,
      "install",
    );
    expect(reward).toEqual(INSTALL_REWARD);
    expect(log).toEqual({ install: "claimed" });
  });

  it("retiennent les notifications jusqu'à l'installation, sauf déjà activées", () => {
    const log: WelcomeLog = { "first-booster": "claimed", install: "proposed" };
    expect(statuses(log, opened)).toEqual([
      ["first-booster", "claimed", true],
      ["install", "locked", true],
      ["notifications", "locked", false],
    ]);
    expect(statuses({ ...log, notifications: "completed" }, opened)[2]).toEqual(
      ["notifications", "claimable", true],
    );
    // Installé sans avoir récupéré le premier booster : rien ne les retient.
    expect(statuses({ install: "completed" }, opened)[2]).toEqual([
      "notifications",
      "locked",
      true,
    ]);
  });
});

describe("welcomeSection", () => {
  const shown = (log: WelcomeLog) =>
    welcomeSection(welcomeProgress(log, opened)).map(
      ({ mission }) => mission.id,
    );

  it("montre tout tant qu'une mission n'est pas récupérée, puis plus rien", () => {
    expect(shown({})).toEqual(["first-booster", "notifications"]);
    expect(
      shown({ "first-booster": "claimed", notifications: "claimed" }),
    ).toEqual([]);
    expect(
      shown({ "first-booster": "waived", notifications: "waived" }),
    ).toEqual([]);
  });

  it("laisse la mission proposée aux missions du jour", () => {
    expect(shown({ install: "proposed" })).toEqual(["first-booster"]);
    expect(shown({ "first-booster": "claimed", install: "proposed" })).toEqual(
      [],
    );
    expect(shown({ install: "completed", notifications: "proposed" })).toEqual([
      "first-booster",
      "install",
    ]);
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
