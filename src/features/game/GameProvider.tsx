"use client";

import {
  createContext,
  startTransition,
  use,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { BoosterOpening, PlayerRepository, Repositories } from "@/data";
import type {
  Album,
  BoosterOfferId,
  Club,
  CosmeticId,
  Leaderboard,
  LocalArea,
  ProposableMissionId,
  PlayerSnapshot,
  RegionId,
  RewardSource,
  SeasonTrack,
} from "@/domain";
import { createServerRepositories } from "./lib/server-repositories";

interface GameCatalog {
  readonly clubs: readonly Club[];
  readonly clubsById: ReadonlyMap<string, Club>;
  readonly albums: readonly Album[];
}

export type OpenedBooster = Pick<BoosterOpening, "cards" | "special">;

/** Actions du joueur. Chacune met l'état partagé à jour une fois terminée. */
interface GameActions {
  /** Cartes tirées (et carte spéciale éventuelle) ; l'état suit tout seul. */
  readonly openBooster: () => Promise<OpenedBooster>;
  readonly buyBoosters: (offerId: BoosterOfferId) => Promise<void>;
  /** Recycle 20 doublons contre un booster bonus. */
  readonly recycleDuplicates: () => Promise<void>;
  /** Récupère une récompense de `pendingRewards` ; renvoie l'état à jour. */
  readonly claimReward: (source: RewardSource) => Promise<PlayerSnapshot>;
  readonly claimAlbumReward: (albumId: string) => Promise<void>;
  readonly claimSeasonTier: (tier: number, track: SeasonTrack) => Promise<void>;
  /** Booster VIP (toutes les 48 h, sans commune) : mêmes cartes en retour. */
  readonly openVipBooster: () => Promise<OpenedBooster>;
  /** Booster local, payé en lingots : 5 clubs de la région ou du département. */
  readonly openLocalBooster: (area: LocalArea) => Promise<OpenedBooster>;
  readonly buyCosmetic: (cosmeticId: CosmeticId) => Promise<void>;
  readonly equipCosmetic: (cosmeticId: CosmeticId) => Promise<void>;
  /** Une mission de bienvenue vient d'être proposée sur ce téléphone. */
  readonly proposeWelcomeMission: (
    missionId: ProposableMissionId,
  ) => Promise<void>;
  /** Le jeu est ouvert depuis l'écran d'accueil. */
  readonly completeInstallMission: () => Promise<void>;
  readonly setUsername: (username: string) => Promise<void>;
  /** Classement du moment (non partagé : chaque écran le demande au besoin). */
  readonly loadLeaderboard: (region: RegionId | null) => Promise<Leaderboard>;
  /** Relit l'état du joueur (un booster gratuit vient d'arriver, par exemple). */
  readonly refresh: () => Promise<void>;
}

type GameState =
  | { readonly status: "loading" }
  | { readonly status: "error" }
  | ({ readonly status: "ready" } & GameCatalog & PlayerSnapshot & GameActions);

export type ReadyGame = Extract<GameState, { status: "ready" }>;

const GameContext = createContext<GameState | null>(null);

/** Dépose l'état du joueur lu par le serveur ; `null` s'il n'a pas pu le lire. */
type SeedPlayer = (snapshot: PlayerSnapshot | null) => void;
const SeedContext = createContext<SeedPlayer | null>(null);

interface GameProviderProps {
  readonly children: ReactNode;
  /** Injectable pour les tests ; par défaut, l'état du joueur est arbitré par le serveur. */
  readonly repositories?: Repositories;
  /**
   * L'état du joueur arrive du serveur avec la page (`<InitialPlayer>`) :
   * inutile de le redemander une fois la page chargée.
   */
  readonly seeded?: boolean;
}

/** L'action du dépôt qui correspond à la récompense. */
function claimFrom(
  store: PlayerRepository,
  source: RewardSource,
): Promise<PlayerSnapshot> {
  switch (source.type) {
    case "streak":
      return store.claimStreak();
    case "giveaway":
      return store.claimGiveaway(source.giveawayId);
    case "album":
      return store.claimAlbumReward(source.albumId);
    case "season":
      return store.claimSeasonTier(source.tier, source.track);
    case "mission":
      return store.claimMission(source.missionId);
    case "welcome":
      return store.claimWelcomeMission(source.missionId);
  }
}

/** Charge l'état du jeu et le partage aux écrans. */
export function GameProvider({
  children,
  repositories: injected,
  seeded = false,
}: GameProviderProps) {
  const [repositories] = useState(() => injected ?? createServerRepositories());
  const [catalog, setCatalog] = useState<GameCatalog | null>(null);
  const [player, setPlayer] = useState<PlayerSnapshot | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  // Sans état fourni par le serveur (ou s'il n'a pas pu le lire), on le demande.
  const [mustFetch, setMustFetch] = useState(!seeded);

  useEffect(() => {
    let isCurrent = true;
    Promise.all([repositories.clubs.list(), repositories.albums.list()])
      .then(([clubs, albums]) => {
        if (!isCurrent) return;
        // Premier rendu de l'écran entier : en transition, React le découpe
        // en tranches courtes au lieu de bloquer le téléphone d'un seul tenant.
        startTransition(() =>
          setCatalog({
            clubs,
            clubsById: new Map(clubs.map((club) => [club.id, club])),
            albums,
          }),
        );
      })
      .catch(() => {
        if (isCurrent) setHasFailed(true);
      });
    return () => {
      isCurrent = false;
    };
  }, [repositories]);

  useEffect(() => {
    if (!mustFetch) return;
    let isCurrent = true;
    repositories.player
      .get()
      .then((snapshot) => {
        if (isCurrent) startTransition(() => setPlayer(snapshot));
      })
      .catch(() => {
        if (isCurrent) setHasFailed(true);
      });
    return () => {
      isCurrent = false;
    };
  }, [repositories, mustFetch]);

  const seed = useMemo<SeedPlayer>(
    () => (snapshot) => {
      // L'état lu par le serveur fait foi : il remplace celui gardé en
      // mémoire (écran restauré par Next.js, éventuellement d'un autre compte).
      // En transition, comme le catalogue : l'écran se dessine par tranches.
      if (snapshot) startTransition(() => setPlayer(snapshot));
      else setMustFetch(true);
    },
    [],
  );

  const actions = useMemo<GameActions>(() => {
    const { player: store, leaderboard } = repositories;
    // Toute action renvoie l'état complet du joueur, publié tel quel.
    const publish = async (snapshot: Promise<PlayerSnapshot>) =>
      setPlayer(await snapshot);
    const reveal = async (
      pending: Promise<BoosterOpening>,
    ): Promise<OpenedBooster> => {
      const { cards, special, player: next } = await pending;
      setPlayer(next);
      return { cards, special };
    };
    return {
      openBooster: () => reveal(store.openBooster()),
      openVipBooster: () => reveal(store.openVipBooster()),
      openLocalBooster: (area) => reveal(store.openLocalBooster(area)),
      buyBoosters: (offerId) => publish(store.buyBoosters(offerId)),
      recycleDuplicates: () => publish(store.recycleDuplicates()),
      claimReward: async (source) => {
        const next = await claimFrom(store, source);
        setPlayer(next);
        return next;
      },
      claimAlbumReward: (albumId) => publish(store.claimAlbumReward(albumId)),
      claimSeasonTier: (tier, track) =>
        publish(store.claimSeasonTier(tier, track)),
      buyCosmetic: (cosmeticId) => publish(store.buyCosmetic(cosmeticId)),
      equipCosmetic: (cosmeticId) => publish(store.equipCosmetic(cosmeticId)),
      proposeWelcomeMission: (missionId) =>
        publish(store.proposeWelcomeMission(missionId)),
      completeInstallMission: () => publish(store.completeInstallMission()),
      setUsername: (username) => publish(store.setUsername(username)),
      loadLeaderboard: (region) => leaderboard.get(region),
      refresh: () => publish(store.get()),
    };
  }, [repositories]);

  const state = useMemo<GameState>(() => {
    if (hasFailed) return { status: "error" };
    if (!catalog || !player) return { status: "loading" };
    return { status: "ready", ...catalog, ...player, ...actions };
  }, [catalog, player, hasFailed, actions]);

  return (
    <SeedContext value={seed}>
      <GameContext value={state}>{children}</GameContext>
    </SeedContext>
  );
}

export function useGame(): GameState {
  const state = use(GameContext);
  if (!state) throw new Error("useGame doit être utilisé sous <GameProvider>.");
  return state;
}

/** Remet au `GameProvider` l'état du joueur lu par le serveur avec la page. */
export function PlayerSeed({
  snapshot,
}: {
  readonly snapshot: PlayerSnapshot | null;
}) {
  const seed = use(SeedContext);
  useEffect(() => {
    seed?.(snapshot);
  }, [seed, snapshot]);
  return null;
}
