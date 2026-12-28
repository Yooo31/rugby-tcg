import { z } from "zod";
import {
  RewardNotClaimableError,
  type Reward,
  type RewardStatus,
} from "./reward";

/**
 * Missions de bienvenue : deux objectifs qui guident un nouveau joueur, une
 * seule fois par compte et sans date, à la différence des missions du jour.
 * Elles se suivent : la seconde se débloque quand la première est récupérée.
 */
const WELCOME_MISSION_IDS = ["first-booster", "notifications"] as const;

export const welcomeMissionIdSchema = z.enum(WELCOME_MISSION_IDS);

export type WelcomeMissionId = z.infer<typeof welcomeMissionIdSchema>;

/** Récompense de la première mission : de quoi enchaîner sur un second booster. */
export const FIRST_BOOSTER_REWARD: Reward = { ingots: 0, boosters: 1 };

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
    id: "notifications",
    title: "Activer les notifications",
    reward: NOTIFICATIONS_REWARD,
  },
];

/**
 * Ce qui est noté pour une mission de bienvenue :
 * - `waived` : elle ne s'applique pas à ce joueur (inscrit avant son arrivée) ;
 * - `completed` : réussie, pas encore récupérée (notifications activées) ;
 * - `claimed` : récompense récupérée.
 * Rien de noté : la mission est à faire.
 */
export const welcomeMarkSchema = z.enum(["waived", "completed", "claimed"]);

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
  /** Faux tant que la mission précédente n'est pas récupérée. */
  readonly isUnlocked: boolean;
}

function isDone(
  mission: WelcomeMission,
  log: WelcomeLog,
  facts: WelcomeFacts,
): boolean {
  const mark = log[mission.id];
  if (mark === "completed" || mark === "claimed") return true;
  return mission.id === "first-booster" && facts.hasOpenedBooster;
}

/**
 * Les missions de bienvenue du joueur, sans celles qui ne s'appliquent pas à
 * lui. Une mission se récupère quand elle est réussie et débloquée.
 */
export function welcomeProgress(
  log: WelcomeLog,
  facts: WelcomeFacts,
): WelcomeMissionProgress[] {
  const missions = WELCOME_MISSIONS.filter(({ id }) => log[id] !== "waived");
  return missions.map((mission, index) => {
    const previous = missions[index - 1];
    const isUnlocked = !previous || log[previous.id] === "claimed";
    const status: RewardStatus =
      log[mission.id] === "claimed"
        ? "claimed"
        : isUnlocked && isDone(mission, log, facts)
          ? "claimable"
          : "locked";
    return { mission, status, isUnlocked };
  });
}

/** Les missions de bienvenue restent à l'écran tant qu'une n'est pas récupérée. */
export function hasWelcomeToShow(
  progress: readonly WelcomeMissionProgress[],
): boolean {
  return progress.some(({ status }) => status !== "claimed");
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
