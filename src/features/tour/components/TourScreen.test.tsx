import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createInMemoryRepositories } from "@/data";
import { GameProvider } from "@/features/game";
import { TourScreen } from "./TourScreen";

describe("TourScreen", () => {
  it("montre chaque région avec son avancement, et ouvre les récompenses", async () => {
    const repositories = createInMemoryRepositories();
    await repositories.player.setUsername("Testeur");
    render(
      <GameProvider repositories={repositories}>
        <TourScreen />
      </GameProvider>,
    );
    const regions = await screen.findByRole("list", { name: "Régions" });
    expect(
      within(regions).getByRole("link", { name: /^Bretagne 0\/9/ }),
    ).toHaveAttribute("href", "/classeur/region-bre");

    await userEvent.click(screen.getByRole("button", { name: /Récompenses/ }));
    expect(
      screen.getByRole("dialog", { name: "Récompenses" }),
    ).toBeInTheDocument();
  });
});
