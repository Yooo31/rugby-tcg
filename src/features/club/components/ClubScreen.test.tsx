import { render, screen } from "@testing-library/react";
import { createInMemoryRepositories } from "@/data";
import { GameProvider } from "@/features/game";
import { ClubScreen } from "./ClubScreen";

describe("ClubScreen", () => {
  it("mène à tout ce qui appartient au joueur", async () => {
    const repositories = createInMemoryRepositories();
    await repositories.player.setUsername("Testeur");
    render(
      <GameProvider repositories={repositories}>
        <ClubScreen />
      </GameProvider>,
    );
    expect(
      await screen.findByRole("heading", { name: "Testeur" }),
    ).toBeInTheDocument();
    expect(
      screen
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual([
      ["Mon classeur", "/classeur"],
      ["Classement", "/classement"],
      ["Passe de saison", "/saison"],
      ["Pass VIP", "/vip"],
      ["Mon compte", "/compte"],
    ]);
  });
});
