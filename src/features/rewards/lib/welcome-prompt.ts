import type {
  PlayerSnapshot,
  ProposableMissionId,
  WelcomeMissionProgress,
} from "@/domain";

/** Ce que l'appareil permet, vu par les missions proposées sur téléphone. */
export interface PromptDevice {
  readonly isPhone: boolean;
  /** Le jeu est ouvert depuis son icône. */
  readonly isStandalone: boolean;
  /** Les notifications peuvent être activées ici et maintenant. */
  readonly canNotify: boolean;
}

type PromptState = Pick<PlayerSnapshot, "welcomeMissions" | "collection">;

/** Ce que le jeu doit dire au serveur en arrivant sur cet appareil. */
type WelcomeSignal =
  | { readonly type: "installed" }
  | { readonly type: "propose"; readonly missionId: ProposableMissionId };

const find = (player: PromptState, id: ProposableMissionId) =>
  player.welcomeMissions.find(({ mission }) => mission.id === id);

const isToDo = (entry: WelcomeMissionProgress | undefined) =>
  entry?.status === "locked";

/**
 * Le prochain signal à envoyer, s'il y en a un : jeu ouvert depuis l'icône,
 * sinon mission à proposer, une à la fois et après le premier booster.
 */
export function welcomeSignal(
  player: PromptState,
  { isPhone, isStandalone, canNotify }: PromptDevice,
): WelcomeSignal | null {
  if (!isPhone) return null;
  const install = find(player, "install");
  if (isStandalone && (!install || isToDo(install)))
    return { type: "installed" };
  if (player.collection.length === 0) return null;
  if (!isStandalone)
    return install ? null : { type: "propose", missionId: "install" };
  const notifications = find(player, "notifications");
  return canNotify && isToDo(notifications) && !notifications?.takesDailySlot
    ? { type: "propose", missionId: "notifications" }
    : null;
}

/**
 * La mission que la popin montre d'elle-même sur cet appareil : ce qui peut
 * s'y faire, ou la récompense qui vient d'y être gagnée.
 */
export function promptedMission(
  player: PromptState,
  { isPhone, isStandalone, canNotify }: PromptDevice,
): WelcomeMissionProgress | null {
  if (!isPhone || player.collection.length === 0) return null;
  const install = find(player, "install");
  if (!isStandalone) return install?.takesDailySlot ? install : null;
  if (install?.status === "claimable") return install;
  const notifications = find(player, "notifications");
  if (!notifications) return null;
  const isHere =
    (canNotify && notifications.takesDailySlot) ||
    notifications.status === "claimable";
  return isHere ? notifications : null;
}
