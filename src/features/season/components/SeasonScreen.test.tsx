import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createInMemoryRepositories } from "@/data";
import { SEASON_TIERS, type PlayerSnapshot, type Season } from "@/domain";
import { GameProvider } from "@/features/game";
import { SeasonScreen } from "./SeasonScreen";

const now = Date.now();
const season: Season = {
  id: "s1",
  title: "Saison d'automne",
  startsAt: now - 1000,
  endsAt: now + 7 * 24 * 60 * 60 * 1000,
};

async function renderSeason(current: Season | null) {
  const repositories = createInMemoryRepositories(undefined, {
    season: current,
  });
  await repositories.player.setUsername("Testeur");
  await repositories.player.openBooster();
  render(
    <GameProvider repositories={repositories}>
      <SeasonScreen />
    </GameProvider>,
  );
}

describe("SeasonScreen", () => {
  it("montre la saison, l'avancement et les trente paliers des deux voies", async () => {
    await renderSeason(season);
    expect(
      await screen.findByRole("heading", { name: "Saison d'automne" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: `Palier 0 / ${SEASON_TIERS}` }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/190 points avant le palier suivant/),
    ).toBeInTheDocument();
    const tiers = within(
      screen.getByRole("list", { name: "Paliers de la saison" }),
    ).getAllByRole("listitem");
    expect(tiers).toHaveLength(SEASON_TIERS);
    expect(
      screen.queryByRole("button", { name: /Récupérer/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: /Acheter Passe de saison, voie payante pour 5,99/,
      }),
    ).toBeInTheDocument();
  });

  it("repère le palier courant et récupère sa récompense gratuite", async () => {
    const user = userEvent.setup();
    const repositories = createInMemoryRepositories(undefined, { season });
    await repositories.player.setUsername("Testeur");
    const start = await repositories.player.get();
    const progress = start.season!;
    const player: PlayerSnapshot = {
      ...start,
      season: {
        ...progress,
        tier: 2,
        tiers: progress.tiers.map((entry) =>
          entry.tier === 2
            ? { ...entry, free: { ...entry.free, status: "claimable" } }
            : entry,
        ),
      },
    };
    const claimSeasonTier = vi.fn(async () => player);
    render(
      <GameProvider
        repositories={{
          ...repositories,
          player: {
            ...repositories.player,
            get: async () => player,
            claimSeasonTier,
          },
        }}
      >
        <SeasonScreen />
      </GameProvider>,
    );
    const track = await screen.findByRole("list", {
      name: "Paliers de la saison",
    });
    const current = within(track)
      .getAllByRole("listitem")
      .find((item) => item.getAttribute("aria-current") === "step")!;
    expect(current).toHaveTextContent("Palier 2");
    await user.click(within(current).getByRole("button"));
    expect(claimSeasonTier).toHaveBeenCalledWith(2, "free");
  });

  it("annonce l'absence de saison", async () => {
    await renderSeason(null);
    expect(
      await screen.findByText("Pas de saison en cours"),
    ).toBeInTheDocument();
  });
});
