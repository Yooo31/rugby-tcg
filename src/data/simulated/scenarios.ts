import { z } from "zod";
import {
  albumClubs,
  dailyMissions,
  vipMissions,
  type Album,
  type Club,
  type OwnedCard,
} from "@/domain";
import { toDayKey } from "@/lib/dates";
import type { PlayerRecord } from "../player/repository";

/**
 * États préparés du serveur simulé : des situations longues ou impossibles à
 * obtenir en jouant (album presque fini, réserve vide, VIP…). Un test en
 * combine plusieurs, appliqués dans l'ordre sur un joueur neuf.
 */
const SCENARIOS = [
  /** Joueur neuf, pseudo déjà choisi : réserve pleine, série du jour 1. */
  "neuf",
  /** Pass VIP en cours (missions et booster VIP). */
  "vip",
  /** Beaucoup de lingots : boutique, cosmétiques, boosters régionaux. */
  "riche",
  /** Réserve vide, série déjà prise, aucun lingot : plus rien à ouvrir. */
  "sans-booster",
  /** Missions du jour terminées, prêtes à récupérer. */
  "missions-terminees",
  /** Album du Top 14 à un club de la fin. */
  "album-presque-fini",
  /** Album du Top 14 complet, récompense à récupérer. */
  "album-complet",
  /** Assez de doublons pour un recyclage. */
  "doublons",
  /** Un booster déjà ouvert : l'écran d'accueil est proposé sur téléphone. */
  "a-installer",
] as const;

export const scenarioSchema = z.enum(SCENARIOS);
export type Scenario = z.infer<typeof scenarioSchema>;

/** Pseudo du joueur simulé (seul le pseudo est public). */
export const SIMULATED_USERNAME = "Testeur";
/** Album préparé par les scénarios d'album. */
export const PREPARED_ALBUM_ID = "division-top14";
/** Lingots du scénario « riche » : de quoi tout acheter plusieurs fois. */
const RICH_INGOTS = 50_000;
/** Exemplaires du club recyclé : 21 doublons, un de plus que le seuil (20). */
const DUPLICATE_COPIES = 22;
/** Durée du pass VIP préparé. */
const VIP_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

interface ScenarioContext {
  readonly now: Date;
  readonly clubs: readonly Club[];
  readonly albums: readonly Album[];
}

const commonCard = (clubId: string, at: Date): OwnedCard => ({
  clubId,
  rarity: "common",
  count: 1,
  firstObtainedAt: at.toISOString(),
});

/** Clubs de l'album préparé, dans l'ordre du catalogue. */
function preparedAlbumClubs({ clubs, albums }: ScenarioContext): Club[] {
  const album = albums.find(({ id }) => id === PREPARED_ALBUM_ID);
  if (!album) throw new Error(`Album ${PREPARED_ALBUM_ID} absent du catalogue`);
  return albumClubs(album, clubs);
}

/** Ajoute des cartes communes, sans doublon avec la collection. */
function withClubs(
  record: PlayerRecord,
  clubs: readonly Club[],
  at: Date,
): PlayerRecord {
  const owned = new Set(record.collection.map(({ clubId }) => clubId));
  const added = clubs
    .filter(({ id }) => !owned.has(id))
    .map(({ id }) => commonCard(id, at));
  return { ...record, collection: [...record.collection, ...added] };
}

const PREPARATIONS: Record<
  Scenario,
  (record: PlayerRecord, context: ScenarioContext) => PlayerRecord
> = {
  neuf: (record) => ({
    ...record,
    username: SIMULATED_USERNAME,
    // Sans quoi la popin couvrirait l'écran que chaque parcours vient tester.
    welcomeMissions: { install: "waived" },
  }),
  vip: (record, { now }) => ({
    ...record,
    vipMemberships: [
      {
        startsAt: now.getTime() - DAY_MS,
        endsAt: now.getTime() + VIP_DAYS * DAY_MS,
      },
    ],
  }),
  riche: (record) => ({
    ...record,
    wallet: { ...record.wallet, ingots: RICH_INGOTS },
  }),
  "sans-booster": (record, { now }) => ({
    ...record,
    reserve: { count: 0, since: now.getTime() },
    wallet: { ingots: 0, bonusBoosters: 0 },
    streak: { count: 1, lastDay: toDayKey(now) },
  }),
  "missions-terminees": (record, { now }) => {
    const day = toDayKey(now);
    // Toutes les missions possibles du jour, VIP comprises : le joueur ne
    // voit que les siennes.
    const missions = [...dailyMissions(day), ...vipMissions(day)];
    return {
      ...record,
      missions: {
        day,
        progress: Object.fromEntries(missions.map((m) => [m.id, m.goal])),
        claimed: [],
      },
    };
  },
  "album-presque-fini": (record, context) =>
    withClubs(record, preparedAlbumClubs(context).slice(1), context.now),
  "album-complet": (record, context) =>
    withClubs(record, preparedAlbumClubs(context), context.now),
  "a-installer": (record, context) => ({
    ...withClubs(record, preparedAlbumClubs(context).slice(0, 1), context.now),
    welcomeMissions: { "first-booster": "claimed" },
  }),
  doublons: (record, context) => {
    const [club] = preparedAlbumClubs(context);
    const others = record.collection.filter(
      (card) => !(card.clubId === club.id && card.rarity === "common"),
    );
    return {
      ...record,
      collection: [
        ...others,
        { ...commonCard(club.id, context.now), count: DUPLICATE_COPIES },
      ],
    };
  },
};

/** Applique les scénarios dans l'ordre ; le pseudo est toujours posé. */
export function prepareRecord(
  record: PlayerRecord,
  scenarios: readonly Scenario[],
  context: ScenarioContext,
): PlayerRecord {
  return ["neuf" as const, ...scenarios].reduce(
    (current, scenario) => PREPARATIONS[scenario](current, context),
    record,
  );
}
