"use server";

import type { z } from "zod";
import type { LeaderboardRepository, PlayerRepository } from "@/data";
import {
  createServerLeaderboard,
  createServerPlayerRepository,
  createServerRateLimiter,
  referralData,
} from "@/data/server";
import type { Leaderboard } from "@/domain";
import { requireAuthUser } from "@/features/auth/server";
import { createRateLimiter, type RateLimiter } from "@/lib/rate-limit";
import {
  gameErrorCode,
  InvalidGameRequestError,
  RateLimitedError,
  type ActionResult,
} from "../lib/action-result";
import {
  ACTION_WINDOW_MS,
  ACTIONS_PER_WINDOW,
  leaderboardRegionSchema,
} from "../lib/inputs";
import {
  executePlayerCommand,
  type PlayerMethod,
  type PlayerResult,
} from "../lib/player-command";
import { simulatedPlayer } from "./simulation";

/**
 * Actions du joueur, arbitrées par le serveur. Chacune est un point d'entrée
 * public : l'identité vient de la session vérifiée, tout paramètre reçu du
 * navigateur est validé avant usage, et le débit est limité par joueur.
 */

const limiter = createServerRateLimiter({
  limit: ACTIONS_PER_WINDOW,
  windowMs: ACTION_WINDOW_MS,
});

/** Serveur simulé (tests de bout en bout) : même limite, comptée en mémoire. */
const simulatedLimiter = createRateLimiter({
  limit: ACTIONS_PER_WINDOW,
  windowMs: ACTION_WINDOW_MS,
});

interface PlayerContext {
  readonly userId: string;
  readonly player: PlayerRepository;
  readonly leaderboard: LeaderboardRepository;
  readonly limiter: RateLimiter;
  /** Parrainage, après toute ouverture de booster. */
  readonly settleReferral: () => Promise<void>;
}

async function playerContext(): Promise<PlayerContext> {
  // Jamais en production : voir `@/lib/simulation`.
  const simulated = await simulatedPlayer();
  if (simulated) {
    return {
      ...simulated,
      userId: simulated.playerId,
      limiter: simulatedLimiter,
      settleReferral: async () => {},
    };
  }
  // Sans session, `requireAuthUser` redirige vers la connexion.
  const user = await requireAuthUser();
  return {
    userId: user.id,
    player: createServerPlayerRepository(user.id),
    leaderboard: createServerLeaderboard(user.id),
    limiter,
    settleReferral: async () => {
      await referralData.settle(user.id);
    },
  };
}

async function run<T>(
  work: (context: PlayerContext) => Promise<T>,
): Promise<ActionResult<T>> {
  // Hors du `try` : une redirection vers la connexion doit remonter.
  const context = await playerContext();
  try {
    if (!(await context.limiter.take(`game:${context.userId}`)))
      throw new RateLimitedError();
    return { ok: true, value: await work(context) };
  } catch (error) {
    const code = gameErrorCode(error);
    if (code) return { ok: false, error: code };
    throw error;
  }
}

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new InvalidGameRequestError();
  return parsed.data;
}

/**
 * Toute action sur l'état du joueur : une méthode de `PlayerRepository` et
 * ses paramètres, validés par `executePlayerCommand`. Les types ne servent
 * qu'au navigateur : le serveur revalide tout ce qu'il reçoit.
 */
export async function playerCommand<M extends PlayerMethod>(
  method: M,
  parameters: Parameters<PlayerRepository[M]>,
): Promise<ActionResult<PlayerResult<M>>> {
  return run(
    ({ player, settleReferral }) =>
      executePlayerCommand(player, method, parameters, {
        afterOpening: settleReferral,
      }) as Promise<PlayerResult<M>>,
  );
}

export async function getLeaderboard(
  region: unknown,
): Promise<ActionResult<Leaderboard>> {
  return run(({ leaderboard }) =>
    leaderboard.get(parse(leaderboardRegionSchema, region)),
  );
}
