import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { createInMemoryRepositories, type Repositories } from "@/data";
import {
  NOTIFICATIONS_REWARD,
  RewardNotClaimableError,
  type Giveaway,
  type WelcomeLog,
} from "@/domain";
import { GameGate, GameProvider, type ReadyGame } from "@/features/game";
import { createSeededRng } from "@/lib/rng";
import { PanelButtons, type GamePanel } from "./PanelButtons";
import { playSound } from "@/lib/sounds";

vi.mock("@/lib/sounds", async (original) => ({
  ...(await original<typeof import("@/lib/sounds")>()),
  playSound: vi.fn(),
}));
beforeEach(() => vi.mocked(playSound).mockClear());

const giveaway: Giveaway = {
  id: "noel",
  title: "Cadeau de Noël",
  reward: { ingots: 100, boosters: 1 },
  startsAt: 0,
  endsAt: Number.MAX_SAFE_INTEGER,
};

function Buttons({ game }: { readonly game: ReadyGame }) {
  const [panel, setPanel] = useState<GamePanel | null>(null);
  return <PanelButtons game={game} open={panel} onOpenChange={setPanel} />;
}

/** Joueur inscrit avant les missions de bienvenue, qui a déjà ses notifications. */
const VETERAN: WelcomeLog = {
  "first-booster": "waived",
  notifications: "waived",
};

async function renderButtons(
  openings: number,
  override: (
    player: Repositories["player"],
  ) => Partial<Repositories["player"]> = () => ({}),
  welcomeMissions: WelcomeLog = VETERAN,
) {
  const repositories = createInMemoryRepositories(createSeededRng(3), {
    giveaways: [giveaway],
    welcomeMissions,
  });
  const { player } = repositories;
  await player.setUsername("Testeur");
  for (let index = 0; index < openings; index += 1) await player.openBooster();
  render(
    <GameProvider
      repositories={{
        ...repositories,
        player: { ...player, ...override(player) },
      }}
    >
      <GameGate>{(game) => <Buttons game={game} />}</GameGate>
    </GameProvider>,
  );
  return player;
}

describe("Panneau Récompenses", () => {
  it("prend tout d'un geste et vide la pastille", async () => {
    const user = userEvent.setup();
    const player = await renderButtons(0);
    // La série du jour (10 lingots) et le cadeau (100 lingots et 1 booster).
    await user.click(
      await screen.findByRole("button", {
        name: "Récompenses, 2 à récupérer",
      }),
    );
    const sheet = screen.getByRole("dialog", { name: "Récompenses" });
    await user.click(
      within(sheet).getByRole("button", { name: "Tout récupérer" }),
    );

    expect(
      await within(sheet).findByText("Tout est récupéré"),
    ).toBeInTheDocument();
    expect(await player.get()).toMatchObject({
      ingots: 110,
      boosters: { bonus: 1 },
    });
    expect(
      screen.getByRole("button", { name: "Récompenses" }),
    ).toBeInTheDocument();
  });

  it("récupère une récompense à la fois si le joueur préfère", async () => {
    const user = userEvent.setup();
    const player = await renderButtons(0);
    await user.click(
      await screen.findByRole("button", { name: /Récompenses/ }),
    );
    await user.click(
      screen.getByRole("button", {
        name: /^Récupérer Cadeau de Noël/,
      }),
    );
    await waitFor(() =>
      expect(screen.queryByText("Cadeau de Noël")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Jour 1")).toBeInTheDocument();
    expect((await player.get()).ingots).toBe(100);
  });

  it("explique un refus au milieu et garde le reste", async () => {
    const user = userEvent.setup();
    const player = await renderButtons(0, () => ({
      claimStreak: async () => {
        throw new RewardNotClaimableError();
      },
    }));
    await user.click(
      await screen.findByRole("button", { name: /Récompenses/ }),
    );
    await user.click(screen.getByRole("button", { name: "Tout récupérer" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Récupéré : +100 lingots et 1 booster. Une récompense n'a pas pu être prise. Cette récompense n'est plus disponible.",
    );
    expect((await player.get()).ingots).toBe(100);
    // Un gain partiel s'entend, une seule fois.
    expect(playSound).toHaveBeenCalledExactlyOnceWith("reward");
  });

  it("reste muet quand rien n'a pu être récupéré", async () => {
    const user = userEvent.setup();
    const refuse = async () => {
      throw new RewardNotClaimableError();
    };
    await renderButtons(0, () => ({
      claimStreak: refuse,
      claimGiveaway: refuse,
    }));
    await user.click(
      await screen.findByRole("button", { name: /Récompenses/ }),
    );
    await user.click(screen.getByRole("button", { name: "Tout récupérer" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^Une récompense n'a pas pu être prise/,
    );
    expect(playSound).not.toHaveBeenCalled();
  });
});

describe("Panneau Missions", () => {
  it("se ferme quand on part voir le pass VIP : l'écran reste en mémoire", async () => {
    const user = userEvent.setup();
    await renderButtons(0);
    await user.click(await screen.findByRole("button", { name: /^Missions/ }));
    const link = screen.getByRole("link", { name: /pass VIP/ });
    link.addEventListener("click", (event) => event.preventDefault());
    await user.click(link);
    expect(
      screen.queryByRole("dialog", { name: "Missions du jour" }),
    ).not.toBeInTheDocument();
  });

  it("montre l'avancement de chaque mission et récupère celles qui sont réussies", async () => {
    const user = userEvent.setup();
    const player = await renderButtons(3);
    const { missions } = await player.get();
    const done = missions.filter(({ status }) => status === "claimable");
    expect(done.length).toBeGreaterThan(0);

    await user.click(
      await screen.findByRole("button", {
        name: `Missions, ${done.length} à récupérer`,
      }),
    );
    const sheet = screen.getByRole("dialog", { name: "Missions du jour" });
    const items = within(sheet).getAllByRole("listitem");
    expect(items).toHaveLength(missions.length);
    missions.forEach(({ mission, progress }, index) => {
      expect(items[index]).toHaveTextContent(mission.title);
      expect(items[index]).toHaveTextContent(`${progress}/${mission.goal}`);
    });

    await user.click(
      within(sheet).getByRole("button", { name: "Tout récupérer" }),
    );
    expect(await within(sheet).findAllByText("Récupérée")).toHaveLength(
      done.length,
    );
    // Seulement les missions : la série et le cadeau attendent toujours.
    expect((await player.get()).streak.status).toBe("claimable");
  });
});

describe("Missions de bienvenue", () => {
  it("débloquent les notifications après le premier booster récupéré", async () => {
    const user = userEvent.setup();
    const player = await renderButtons(1, undefined, {
      notifications: "completed",
    });
    await user.click(await screen.findByRole("button", { name: /^Missions/ }));
    const welcome = screen.getByRole("region", { name: "Bienvenue" });
    expect(
      within(welcome).getByText("Après la première mission"),
    ).toBeInTheDocument();

    await user.click(
      within(welcome).getByRole("button", {
        name: /^Récupérer Ouvrir votre premier booster/,
      }),
    );
    await user.click(
      await within(welcome).findByRole("button", {
        name: /^Récupérer Activer les notifications/,
      }),
    );
    // Tout récupéré : la section s'en va.
    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: "Bienvenue" }),
      ).not.toBeInTheDocument(),
    );
    expect((await player.get()).ingots).toBe(NOTIFICATIONS_REWARD.ingots);
  });

  it("montrent de quoi activer les notifications tant qu'elles ne le sont pas", async () => {
    const user = userEvent.setup();
    await renderButtons(0, undefined, { "first-booster": "waived" });
    await user.click(await screen.findByRole("button", { name: /^Missions/ }));
    const welcome = screen.getByRole("region", { name: "Bienvenue" });
    expect(
      within(welcome).getByText("Activer les notifications"),
    ).toBeInTheDocument();
    // jsdom ne connaît pas Web Push : le jeu le dit plutôt que d'échouer.
    expect(
      await within(welcome).findByText(
        "Ce navigateur ne permet pas les notifications.",
      ),
    ).toBeInTheDocument();
  });
});
