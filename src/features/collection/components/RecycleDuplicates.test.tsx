import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToastProvider } from "@/components/ui/toast";
import { createInMemoryRepositories } from "@/data";
import { BOOSTER_REFILL_MS } from "@/domain";
import { gameErrorMessage, GameGate, GameProvider } from "@/features/game";
import { RecycleDuplicates } from "../index";

/** Aléa nul : chaque booster tire les 5 mêmes clubs, en commune. */
const sameDraw = () => 0;

/** Joueur qui a ouvert `openings` boosters : 5 doublons à chacun après le premier. */
async function renderAfterOpenings(openings: number) {
  let now = new Date("2026-10-13T09:00:00Z").getTime();
  const repositories = createInMemoryRepositories(sameDraw, {
    now: () => new Date(now),
  });
  await repositories.player.setUsername("Testeur");
  for (let opening = 0; opening < openings; opening += 1) {
    await repositories.player.openBooster();
    now += BOOSTER_REFILL_MS;
  }
  render(
    <GameProvider repositories={repositories}>
      <ToastProvider describeError={gameErrorMessage}>
        <GameGate>{(game) => <RecycleDuplicates game={game} />}</GameGate>
      </ToastProvider>
    </GameProvider>,
  );
  return repositories;
}

const recycleButton = () => screen.findByRole("button", { name: /Recycler/ });

describe("RecycleDuplicates", () => {
  it("échange 20 doublons contre un booster et l'annonce", async () => {
    const user = userEvent.setup();
    const { player } = await renderAfterOpenings(6);
    expect(await screen.findByText("25 doublons")).toBeInTheDocument();

    await user.click(await recycleButton());

    expect(
      (await screen.findAllByText("Doublons recyclés : +1 booster")).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText("5 doublons")).toBeInTheDocument();
    expect((await player.get()).boosters.bonus).toBe(1);
  });

  it("montre l'avancement et ce qu'il manque sous 20 doublons", async () => {
    await renderAfterOpenings(4);
    expect(await screen.findByText("15 doublons")).toBeInTheDocument();
    expect(
      screen.getByText("Encore 5 doublons pour un booster."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("progressbar", { name: "15 doublons sur 20" }),
    ).toHaveAttribute("aria-valuenow", "75");
    expect(await recycleButton()).toBeDisabled();
  });

  it("accorde au singulier et accepte un joueur sans doublon", async () => {
    await renderAfterOpenings(1);
    expect(await screen.findByText("0 doublon")).toBeInTheDocument();
    expect(await recycleButton()).toBeDisabled();
  });
});
