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

/**
 * Actions du joueur, arbitrées par le serveur. Chacune est un point d'entrée
 * public : l'identité vient de la session vérifiée, tout paramètre reçu du
 * navigateur est validé avant usage, et le débit est limité par joueur.
 */

const limiter = createServerRateLimiter({
  limit: ACTIONS_PER_WINDOW,
  windowMs: ACTION_WINDOW_MS,
});

interface PlayerContext {
  readonly userId: string;
  readonly player: PlayerRepository;
  readonly leaderboard: LeaderboardRepository;
}

async function run<T>(
  work: (context: PlayerContext) => Promise<T>,
): Promise<ActionResult<T>> {
  // Hors du `try` : sans session, `requireAuthUser` redirige vers la connexion.
  const user = await requireAuthUser();
  try {
    if (!(await limiter.take(`game:${user.id}`))) throw new RateLimitedError();
    return {
      ok: true,
      value: await work({
        userId: user.id,
        player: createServerPlayerRepository(user.id),
        leaderboard: createServerLeaderboard(user.id),
      }),
    };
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
    ({ player, userId }) =>
      executePlayerCommand(player, method, parameters, {
        afterOpening: async () => {
          await referralData.settle(userId);
        },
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
