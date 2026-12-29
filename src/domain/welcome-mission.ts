import { z } from "zod";
import {
  RewardNotClaimableError,
  type Reward,
  type RewardStatus,
} from "./reward";

/**
 * Missions de bienvenue : des objectifs qui guident un nouveau joueur, une
 * seule fois par compte et sans date, à la différence des missions du jour.
 * Elles se suivent : premier booster, écran d'accueil, notifications.
 */
const WELCOME_MISSION_IDS = [
  "first-booster",
  "install",
  "notifications",
] as const;

export const welcomeMissionIdSchema = z.enum(WELCOME_MISSION_IDS);

export type WelcomeMissionId = z.infer<typeof welcomeMissionIdSchema>;

/** Récompense de la première mission : de quoi enchaîner sur un second booster. */
export const FIRST_BOOSTER_REWARD: Reward = { ingots: 0, boosters: 1 };

/** Récompense du jeu ajouté à l'écran d'accueil : le prix d'un booster. */
export const INSTALL_REWARD: Reward = { ingots: 100, boosters: 0 };

/**
 * Récompense des notifications, plus forte : c'est le geste qui fait revenir
 * le joueur (docs/economie.md, section 2 bis).
 */
export const NOTIFICATIONS_REWARD: Reward = { ingots: 100, boosters: 1 };

interface WelcomeMission {
  readonly id: WelcomeMissionId;
  readonly title: string;
  readonly reward: Reward;
}

/** Les missions de bienvenue, dans l'ordre où elles se débloquent. */
const WELCOME_MISSIONS: readonly WelcomeMission[] = [
  {
    id: "first-booster",
    title: "Ouvrir votre premier booster",
    reward: FIRST_BOOSTER_REWARD,
  },
  {
    id: "install",
    title: "Ajouter le jeu à l'écran d'accueil",
    reward: INSTALL_REWARD,
  },
  {
    id: "notifications",
    title: "Activer les notifications",
    reward: NOTIFICATIONS_REWARD,
  },
];

/**
 * Ce qui est noté pour une mission de bienvenue :
 * - `waived` : elle ne s'applique pas à ce joueur (inscrit avant son arrivée) ;
 * - `proposed` : proposée sur un téléphone capable de la faire. Elle prend la
 *   place d'une mission du jour jusqu'à sa réussite ;
 * - `completed` : réussie, pas encore récupérée ;
 * - `claimed` : récompense récupérée.
 * Rien de noté : la mission est à faire.
 */
export const welcomeMarkSchema = z.enum([
  "waived",
  "proposed",
  "completed",
  "claimed",
]);

export type WelcomeMark = z.infer<typeof welcomeMarkSchema>;

/** Avancement d'un joueur sur ses missions de bienvenue, gardé à vie. */
export const welcomeLogSchema = z.partialRecord(
  welcomeMissionIdSchema,
  welcomeMarkSchema,
);

export type WelcomeLog = Readonly<z.infer<typeof welcomeLogSchema>>;

export const EMPTY_WELCOME_LOG: WelcomeLog = {};

/** Ce que le jeu sait par ailleurs du joueur, et qui fait avancer les missions. */
interface WelcomeFacts {
  /** Le joueur a déjà ouvert un booster (sa collection n'est pas vide). */
  readonly hasOpenedBooster: boolean;
}

/** Une mission de bienvenue, vue par le joueur. */
export interface WelcomeMissionProgress {
  readonly mission: WelcomeMission;
  readonly status: RewardStatus;
  /** Faux tant qu'une mission d'avant reste à faire. */
  readonly isUnlocked: boolean;
  /** Elle prend en ce moment la place d'une mission du jour. */
  readonly takesDailySlot: boolean;
}

/**
 * Missions proposées par popin sur téléphone, dans l'ordre. Retirer
 * « notifications » d'ici suffit pour qu'elles ne prennent plus de place.
 */
const PROPOSABLE_MISSION_IDS = ["install", "notifications"] as const;

export const proposableMissionIdSchema = z.enum(PROPOSABLE_MISSION_IDS);

export type ProposableMissionId = z.infer<typeof proposableMissionIdSchema>;

/** La mission qui prend la place d'une mission du jour : une seule à la fois. */
export function dailySlotMission(log: WelcomeLog): ProposableMissionId | null {
  return PROPOSABLE_MISSION_IDS.find((id) => log[id] === "proposed") ?? null;
}

const isSettled = (mark: WelcomeMark | undefined) =>
  mark === "completed" || mark === "claimed";

function isDone(
  mission: WelcomeMission,
  log: WelcomeLog,
  facts: WelcomeFacts,
): boolean {
  if (isSettled(log[mission.id])) return true;
  return mission.id === "first-booster" && facts.hasOpenedBooster;
}

/**
 * Les notifications attendent le premier booster récupéré, sauf si le jeu est
 * déjà installé, et l'écran d'accueil s'il a été proposé : sur iPhone, elles ne
 * marchent qu'une fois le jeu installé. Déjà activées, elles ne sont plus
 * retenues par l'installation.
 */
function isUnlocked(id: WelcomeMissionId, log: WelcomeLog): boolean {
  if (id !== "notifications") return true;
  if (isSettled(log.install) || log.notifications === "proposed") return true;
  const first = log["first-booster"];
  if (first !== "claimed" && first !== "waived") return false;
  return log.install !== "proposed" || isSettled(log.notifications);
}

/**
 * Les missions de bienvenue du joueur, sans celles qui ne s'appliquent pas à
 * lui : l'écran d'accueil n'apparaît qu'une fois proposé sur un téléphone.
 * Une mission se récupère quand elle est réussie et débloquée.
 */
export function welcomeProgress(
  log: WelcomeLog,
  facts: WelcomeFacts,
): WelcomeMissionProgress[] {
  const missions = WELCOME_MISSIONS.filter(({ id }) =>
    id === "install" && !log.install ? false : log[id] !== "waived",
  );
  const slot = dailySlotMission(log);
  return missions.map((mission) => {
    const unlocked = isUnlocked(mission.id, log);
    const status: RewardStatus =
      log[mission.id] === "claimed"
        ? "claimed"
        : unlocked && isDone(mission, log, facts)
          ? "claimable"
          : "locked";
    return {
      mission,
      status,
      isUnlocked: unlocked,
      takesDailySlot: mission.id === slot,
    };
  });
}

/**
 * Les missions de la rubrique « Bienvenue », tant qu'une n'est pas récupérée.
 * Une mission qui tient une place du jour est montrée avec les missions du
 * jour : ici, ni elle ni celles qu'elle retient, pour ne pas la doubler.
 */
export function welcomeSection(
  progress: readonly WelcomeMissionProgress[],
): readonly WelcomeMissionProgress[] {
  const hasSlot = progress.some(({ takesDailySlot }) => takesDailySlot);
  const shown = hasSlot
    ? progress.filter((entry) => entry.isUnlocked && !entry.takesDailySlot)
    : progress;
  return shown.some(({ status }) => status !== "claimed") ? shown : [];
}

/**
 * Note qu'une mission vient d'être proposée au joueur, sur un appareil capable
 * de la faire : elle prend alors la place d'une mission du jour. Sans effet si
 * elle est déjà notée, avant le premier booster, ou si ce n'est pas son tour.
 */
export function proposeWelcomeMission(
  log: WelcomeLog,
  facts: WelcomeFacts,
  missionId: ProposableMissionId,
): WelcomeLog {
  if (log[missionId] || !facts.hasOpenedBooster) return log;
  if (missionId === "notifications" && !isSettled(log.install)) return log;
  return { ...log, [missionId]: "proposed" };
}

/** Le jeu vient de s'ouvrir depuis l'écran d'accueil : mission réussie. */
export function completeInstallMission(log: WelcomeLog): WelcomeLog {
  return !log.install || log.install === "proposed"
    ? { ...log, install: "completed" }
    : log;
}

interface WelcomeClaim {
  readonly log: WelcomeLog;
  readonly reward: Reward;
}

/** Récupère une mission de bienvenue ; lève une erreur si elle n'est pas à prendre. */
export function claimWelcomeMission(
  log: WelcomeLog,
  facts: WelcomeFacts,
  missionId: WelcomeMissionId,
): WelcomeClaim {
  const entry = welcomeProgress(log, facts).find(
    ({ mission }) => mission.id === missionId,
  );
  if (entry?.status !== "claimable") throw new RewardNotClaimableError();
  return {
    log: { ...log, [missionId]: "claimed" },
    reward: entry.mission.reward,
  };
}
