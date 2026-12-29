import { z } from "zod";
import type { PlayerRepository } from "@/data";
import {
  cosmeticIdSchema,
  localAreaSchema,
  proposableMissionIdSchema,
  seasonTrackSchema,
  usernameSchema,
  welcomeMissionIdSchema,
} from "@/domain";
import { InvalidGameRequestError } from "./action-result";
import {
  giveawayIdSchema,
  offerIdSchema,
  rewardIdSchema,
  seasonTierSchema,
} from "./inputs";

/**
 * Une commande du joueur : le nom d'une méthode de `PlayerRepository` et ses
 * paramètres. C'est le seul chemin entre le navigateur et l'état du joueur ;
 * une action nouvelle s'ajoute au dépôt, puis ici, en une ligne.
 */

/** Paramètres attendus par chaque méthode, validés avant tout usage. */
const PARAMETERS = {
  get: z.tuple([]),
  openBooster: z.tuple([]),
  buyBoosters: z.tuple([offerIdSchema]),
  recycleDuplicates: z.tuple([]),
  claimMission: z.tuple([rewardIdSchema]),
  claimWelcomeMission: z.tuple([welcomeMissionIdSchema]),
  proposeWelcomeMission: z.tuple([proposableMissionIdSchema]),
  completeInstallMission: z.tuple([]),
  claimAlbumReward: z.tuple([rewardIdSchema]),
  claimSeasonTier: z.tuple([seasonTierSchema, seasonTrackSchema]),
  claimGiveaway: z.tuple([giveawayIdSchema]),
  claimStreak: z.tuple([]),
  openVipBooster: z.tuple([]),
  openLocalBooster: z.tuple([localAreaSchema]),
  buyCosmetic: z.tuple([cosmeticIdSchema]),
  equipCosmetic: z.tuple([cosmeticIdSchema]),
  setUsername: z.tuple([usernameSchema]),
} satisfies {
  // Chaque méthode du dépôt a ses paramètres, ni plus ni moins.
  readonly [M in keyof PlayerRepository]: z.ZodType<
    Parameters<PlayerRepository[M]>
  >;
};

export type PlayerMethod = keyof PlayerRepository;

export const PLAYER_METHODS = Object.keys(PARAMETERS) as PlayerMethod[];

/** Ce que renvoie une méthode : un état du joueur, ou une ouverture. */
export type PlayerResult<M extends PlayerMethod> = Awaited<
  ReturnType<PlayerRepository[M]>
>;

const methodSchema = z.enum(PLAYER_METHODS);

interface CommandHooks {
  /**
   * Après toute ouverture de booster (gratuit, bonus, VIP ou régional) :
   * le parrainage compte les jours d'ouverture, toutes sources confondues.
   */
  readonly afterOpening: () => Promise<void>;
}

/**
 * Valide une commande venue du navigateur, l'exécute sur le dépôt du joueur
 * et renvoie son résultat. Rejette avec `InvalidGameRequestError` si la
 * méthode ou ses paramètres sont invalides, sans rien appeler.
 */
export async function executePlayerCommand(
  player: PlayerRepository,
  method: unknown,
  parameters: unknown,
  hooks: CommandHooks,
): Promise<PlayerResult<PlayerMethod>> {
  const name = methodSchema.safeParse(method);
  if (!name.success) throw new InvalidGameRequestError();
  const args = PARAMETERS[name.data].safeParse(parameters);
  if (!args.success) throw new InvalidGameRequestError();
  // Les paramètres viennent d'être validés par le schéma de cette méthode :
  // TypeScript ne sait pas relier les deux à travers l'union des noms.
  const call = player[name.data] as (
    ...values: readonly unknown[]
  ) => Promise<PlayerResult<PlayerMethod>>;
  const result = await call.apply(player, args.data);
  if ("cards" in result) {
    // Le parrainage ne doit jamais faire échouer l'ouverture : il sera
    // retenté à la prochaine.
    await hooks.afterOpening().catch((error: unknown) => {
      console.error("Récompense de parrainage reportée", error);
    });
  }
  return result;
}
