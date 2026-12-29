import { welcomeProgress, type OwnedCard, type WelcomeLog } from "@/domain";
import {
  promptedMission,
  welcomeSignal,
  type PromptDevice,
} from "./welcome-prompt";

const CARD: OwnedCard = {
  clubId: "toulouse",
  rarity: "common",
  count: 1,
  firstObtainedAt: "2026-12-29T09:00:00.000Z",
};

const player = (log: WelcomeLog, hasOpened = true) => ({
  collection: hasOpened ? [CARD] : [],
  welcomeMissions: welcomeProgress(log, { hasOpenedBooster: hasOpened }),
});

const BROWSER: PromptDevice = {
  isPhone: true,
  isStandalone: false,
  canNotify: true,
};
const APP: PromptDevice = { ...BROWSER, isStandalone: true };
const COMPUTER: PromptDevice = { ...BROWSER, isPhone: false };

const prompted = (log: WelcomeLog, device: PromptDevice, hasOpened = true) =>
  promptedMission(player(log, hasOpened), device)?.mission.id ?? null;

describe("welcomeSignal", () => {
  it("propose l'écran d'accueil dans le navigateur, après le premier booster", () => {
    expect(welcomeSignal(player({}, false), BROWSER)).toBeNull();
    expect(welcomeSignal(player({}), BROWSER)).toEqual({
      type: "propose",
      missionId: "install",
    });
    expect(welcomeSignal(player({ install: "proposed" }), BROWSER)).toBeNull();
  });

  it("signale le jeu ouvert depuis son icône, puis propose les notifications", () => {
    for (const log of [{}, { install: "proposed" }] as const)
      expect(welcomeSignal(player(log), APP)).toEqual({ type: "installed" });
    const installed: WelcomeLog = { install: "completed" };
    expect(welcomeSignal(player(installed), APP)).toEqual({
      type: "propose",
      missionId: "notifications",
    });
    expect(
      welcomeSignal(player(installed), { ...APP, canNotify: false }),
    ).toBeNull();
    expect(
      welcomeSignal(player({ ...installed, notifications: "proposed" }), APP),
    ).toBeNull();
    expect(
      welcomeSignal(player({ ...installed, notifications: "waived" }), APP),
    ).toBeNull();
  });

  it("ne dit rien depuis un ordinateur", () => {
    expect(welcomeSignal(player({}), COMPUTER)).toBeNull();
  });
});

describe("promptedMission", () => {
  it("montre ce qui se fait sur cet appareil", () => {
    expect(prompted({ install: "proposed" }, BROWSER)).toBe("install");
    expect(prompted({ install: "proposed" }, COMPUTER)).toBeNull();
    expect(prompted({ install: "completed" }, APP)).toBe("install");
    const installed: WelcomeLog = { install: "claimed" };
    expect(prompted({ ...installed, notifications: "proposed" }, APP)).toBe(
      "notifications",
    );
    expect(prompted({ ...installed, notifications: "completed" }, APP)).toBe(
      "notifications",
    );
    expect(
      prompted({ ...installed, notifications: "proposed" }, BROWSER),
    ).toBeNull();
    expect(
      prompted({ ...installed, notifications: "claimed" }, APP),
    ).toBeNull();
    expect(prompted({ ...installed, notifications: "waived" }, APP)).toBeNull();
  });

  it("attend le premier booster", () => {
    expect(prompted({ install: "completed" }, APP, false)).toBeNull();
  });
});
