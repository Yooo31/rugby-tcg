import type { PlayerRepository } from "@/data";
import {
  createServerLeaderboard,
  createServerPlayerRepository,
  referralData,
} from "@/data/server";
import { InsufficientIngotsError, type PlayerSnapshot } from "@/domain";
import { requireAuthUser } from "@/features/auth/server";
import { ACTION_WINDOW_MS, ACTIONS_PER_WINDOW } from "../lib/inputs";
import { getLeaderboard, playerCommand } from "./actions";
import { simulatedPlayer } from "./simulation";

// `src/test/setup.ts` double ces actions pour les écrans : ici, les vraies.
vi.unmock("@/features/game/server/actions");
vi.mock("server-only", () => ({}));

const PLAYER = "0b6c1f0e-8a3c-4f1d-9a52-2e7d3c4b5a69";

// Le limiteur est créé au chargement du module : sa doublure doit exister
// avant l'import de `./actions`, d'où `vi.hoisted`.
const limiter = vi.hoisted(() => ({
  take: vi.fn<(key: string) => Promise<boolean>>(async () => true),
  options: null as { limit: number; windowMs: number } | null,
}));

// Hors serveur simulé par défaut ; un test l'allume.
vi.mock("./simulation", () => ({ simulatedPlayer: vi.fn(async () => null) }));
vi.mock("@/features/auth/server", () => ({
  requireAuthUser: vi.fn(async () => ({ id: PLAYER, email: "joueur@club.fr" })),
}));
vi.mock("@/data/server", () => ({
  createServerRateLimiter: (options: { limit: number; windowMs: number }) => {
    limiter.options = options;
    return { take: limiter.take };
  },
  createServerPlayerRepository: vi.fn(),
  createServerLeaderboard: vi.fn(),
  referralData: { settle: vi.fn(async () => undefined) },
}));

const SNAPSHOT = { wallet: { ingots: 120 } } as unknown as PlayerSnapshot;
const OPENING = { snapshot: SNAPSHOT, cards: [] };

function withPlayer(methods: Partial<Record<keyof PlayerRepository, unknown>>) {
  vi.mocked(createServerPlayerRepository).mockReturnValue(
    methods as unknown as PlayerRepository,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  limiter.take.mockResolvedValue(true);
  withPlayer({
    get: vi.fn(async () => SNAPSHOT),
    openBooster: vi.fn(async () => OPENING),
  });
});

describe("playerCommand", () => {
  it("limite le débit à la valeur annoncée, par joueur", async () => {
    expect(limiter.options).toEqual({
      limit: ACTIONS_PER_WINDOW,
      windowMs: ACTION_WINDOW_MS,
    });
    await playerCommand("get", []);
    expect(limiter.take).toHaveBeenCalledWith(`game:${PLAYER}`);
  });

  it("agit sur le joueur de la session et renvoie son état", async () => {
    expect(await playerCommand("get", [])).toEqual({
      ok: true,
      value: SNAPSHOT,
    });
    expect(createServerPlayerRepository).toHaveBeenCalledWith(PLAYER);
    expect(referralData.settle).not.toHaveBeenCalled();
  });

  it("solde le parrainage du joueur de la session après une ouverture", async () => {
    expect(await playerCommand("openBooster", [])).toEqual({
      ok: true,
      value: OPENING,
    });
    expect(referralData.settle).toHaveBeenCalledWith(PLAYER);
  });

  it("refuse sans rien exécuter quand le joueur va trop vite", async () => {
    const get = vi.fn(async () => SNAPSHOT);
    withPlayer({ get });
    limiter.take.mockResolvedValue(false);
    expect(await playerCommand("get", [])).toEqual({
      ok: false,
      error: "rate-limited",
    });
    // Le dépôt peut être construit (sans requête) : aucune méthode ne tourne.
    expect(get).not.toHaveBeenCalled();
  });

  it("transforme un refus du domaine en code", async () => {
    withPlayer({
      buyBoosters: vi.fn(async () => {
        throw new InsufficientIngotsError();
      }),
    });
    expect(await playerCommand("buyBoosters", ["single"])).toEqual({
      ok: false,
      error: "insufficient-ingots",
    });
  });

  it("refuse des paramètres invalides venus du navigateur", async () => {
    const buyBoosters = vi.fn();
    withPlayer({ buyBoosters });
    expect(
      await playerCommand("buyBoosters", [
        "gratuit-pour-tous",
      ] as unknown as Parameters<PlayerRepository["buyBoosters"]>),
    ).toEqual({ ok: false, error: "invalid-request" });
    expect(buyBoosters).not.toHaveBeenCalled();
  });

  it("laisse passer une panne imprévue, pour qu'elle soit signalée", async () => {
    withPlayer({
      get: vi.fn(async () => {
        throw new Error("Base injoignable");
      }),
    });
    await expect(playerCommand("get", [])).rejects.toThrow("Base injoignable");
  });

  it("n'avale pas la redirection vers la connexion d'un visiteur sans session", async () => {
    const redirect = new Error("NEXT_REDIRECT");
    vi.mocked(requireAuthUser).mockRejectedValueOnce(redirect);
    await expect(playerCommand("get", [])).rejects.toBe(redirect);
    expect(limiter.take).not.toHaveBeenCalled();
  });
});

describe("getLeaderboard", () => {
  const get = vi.fn(async () => ({ entries: [] }));

  beforeEach(() => {
    vi.mocked(createServerLeaderboard).mockReturnValue({ get } as never);
  });

  it("lit le classement vu par le joueur de la session", async () => {
    expect(await getLeaderboard("occ")).toEqual({
      ok: true,
      value: { entries: [] },
    });
    expect(createServerLeaderboard).toHaveBeenCalledWith(PLAYER);
    expect(get).toHaveBeenCalledWith("occ");
  });

  it("accepte la France entière", async () => {
    await getLeaderboard(null);
    expect(get).toHaveBeenCalledWith(null);
  });

  it("refuse une région inconnue", async () => {
    expect(await getLeaderboard("atlantide")).toEqual({
      ok: false,
      error: "invalid-request",
    });
    expect(get).not.toHaveBeenCalled();
  });
});

describe("serveur simulé", () => {
  it("sert le joueur simulé, sans session ni parrainage", async () => {
    const openBooster = vi.fn(async () => OPENING);
    vi.mocked(simulatedPlayer).mockResolvedValueOnce({
      playerId: "simule",
      player: { openBooster },
    } as never);
    expect(await playerCommand("openBooster", [])).toEqual({
      ok: true,
      value: OPENING,
    });
    expect(openBooster).toHaveBeenCalled();
    expect(requireAuthUser).not.toHaveBeenCalled();
    expect(referralData.settle).not.toHaveBeenCalled();
  });
});
