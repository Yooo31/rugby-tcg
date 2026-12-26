import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { createInMemoryRepositories } from "@/data";
import { GameProvider } from "@/features/game";
import { BinderAlbumScreen } from "./BinderAlbumScreen";
import { BinderScreen } from "./BinderScreen";

async function renderScreen(ui: ReactNode) {
  const repositories = createInMemoryRepositories();
  await repositories.player.setUsername("Testeur");
  await repositories.player.openBooster();
  render(<GameProvider repositories={repositories}>{ui}</GameProvider>);
}

describe("BinderScreen", () => {
  it("s'ouvre sur les cartes et mène aux albums, avec un retour à Mon club", async () => {
    await renderScreen(<BinderScreen />);
    expect(
      (await screen.findAllByRole("button", { name: /, carte / })).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole("link", { name: "Retour à Mon club" }),
    ).toHaveAttribute("href", "/club");

    await userEvent.click(screen.getByRole("button", { name: "Albums" }));
    expect(screen.getByRole("link", { name: /^Top 14/ })).toHaveAttribute(
      "href",
      "/classeur/division-top14",
    );
  });
});

describe("BinderAlbumScreen", () => {
  it("ouvre l'album demandé, avec un retour au classeur", async () => {
    await renderScreen(<BinderAlbumScreen albumId="division-top14" />);
    expect(
      await screen.findByRole("heading", { name: "Top 14" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Retour au classeur" }),
    ).toHaveAttribute("href", "/classeur");
  });
});
