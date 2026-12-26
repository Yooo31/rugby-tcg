import { render, screen } from "@testing-library/react";
import { createInMemoryRepositories } from "@/data";
import { MAX_FREE_BOOSTERS } from "@/domain";
import { createSeededRng } from "@/lib/rng";
import { GameProvider } from "./GameProvider";
import { GameShell } from "./GameShell";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

async function renderShell(openings: number) {
  const repositories = createInMemoryRepositories(createSeededRng(4));
  for (let index = 0; index < openings; index += 1)
    await repositories.player.openBooster();
  render(
    <GameProvider repositories={repositories}>
      <GameShell>
        <p>Écran</p>
      </GameShell>
    </GameProvider>,
  );
  return repositories;
}

describe("GameShell", () => {
  it("montre la progression, qui ouvre le classeur, et les lingots, qui mènent à la boutique", async () => {
    const repositories = await renderShell(1);
    const { collection } = await repositories.player.get();
    const total = (await repositories.clubs.list()).length;
    const owned = new Set(collection.map(({ clubId }) => clubId)).size;

    const progress = await screen.findByRole("link", { name: /^Mon classeur/ });
    expect(progress).toHaveTextContent(`${owned} / ${total} clubs`);
    expect(progress).toHaveAttribute("href", "/classeur");
    expect(
      screen.getByRole("link", { name: "Boutique : 0 lingots" }),
    ).toHaveAttribute("href", "/boutique");
  });

  it("compte les boosters à ouvrir sur l'onglet central", async () => {
    await renderShell(1);
    expect(
      await screen.findByRole("link", {
        name: `Boosters ${MAX_FREE_BOOSTERS - 1} à ouvrir`,
      }),
    ).toBeInTheDocument();
  });
});
