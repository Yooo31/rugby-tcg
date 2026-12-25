import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createInMemoryRepositories } from "@/data";
import { BOOSTER_SIZE, MAX_FREE_BOOSTERS } from "@/domain";
import { GameProvider } from "@/features/game";
import { createSeededRng } from "@/lib/rng";
import { BoosterScreen } from "./BoosterScreen";

async function renderScreen() {
  const repositories = createInMemoryRepositories(createSeededRng(5));
  await repositories.player.setUsername("Testeur");
  render(
    <GameProvider repositories={repositories}>
      <BoosterScreen />
    </GameProvider>,
  );
  return repositories;
}

describe("BoosterScreen", () => {
  it("ouvre un booster, révèle ses cartes puis les range dans la collection", async () => {
    const user = userEvent.setup();
    const repositories = await renderScreen();

    await user.click(
      await screen.findByRole("button", { name: "Ouvrir le booster" }),
    );
    expect(
      await screen.findByRole(
        "list",
        { name: `Carte 1 sur ${BOOSTER_SIZE}` },
        { timeout: 3000 },
      ),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Tout révéler" }));

    expect(
      await screen.findByRole("heading", { name: "Essai transformé" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: `Ouvrir un autre (${MAX_FREE_BOOSTERS - 1})`,
      }),
    ).toBeInTheDocument();
    expect((await repositories.player.get()).collection).toHaveLength(
      BOOSTER_SIZE,
    );
  });

  it("ramène à la boutique après le dernier booster, sans impasse", async () => {
    const user = userEvent.setup();
    const repositories = await renderScreen();
    // Il ne reste qu'un booster gratuit à ouvrir dans l'écran.
    for (let opening = 1; opening < MAX_FREE_BOOSTERS; opening += 1)
      await repositories.player.openBooster();

    await user.click(
      await screen.findByRole("button", { name: "Ouvrir le booster" }),
    );
    await user.click(
      await screen.findByRole(
        "button",
        { name: "Tout révéler" },
        { timeout: 3000 },
      ),
    );
    await user.click(
      await screen.findByRole("button", { name: "Retour aux boosters" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Réserve vide" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /\+1 booster/ }),
    ).toBeInTheDocument();
  });
});

describe("BoosterScreen, sachets", () => {
  const packShown = () =>
    document.querySelector('img[src^="/boosters/"]')?.getAttribute("src");

  /** Joueur riche et VIP, dont les ouvertures passent toutes par `openBooster`. */
  async function renderRichPlayer(fails = false) {
    const repositories = createInMemoryRepositories(createSeededRng(5));
    const { player } = repositories;
    await player.setUsername("Testeur");
    const snapshot = await player.get();
    const open = async () => {
      if (fails) throw new Error("serveur injoignable");
      return player.openBooster();
    };
    render(
      <GameProvider
        repositories={{
          ...repositories,
          player: {
            ...player,
            get: async () => ({
              ...snapshot,
              ingots: 500,
              vip: {
                ...snapshot.vip,
                booster: { status: "ready", readyAt: null },
              },
            }),
            openRegionalBooster: open,
            openVipBooster: open,
          },
        }}
      >
        <BoosterScreen />
      </GameProvider>,
    );
  }

  it.each([
    [/Ouvrir un booster régional/, "/boosters/regional.webp"],
    [/Ouvrir le booster VIP/, "/boosters/vip.webp"],
  ])("%s ouvre son propre sachet", async (name, image) => {
    const user = userEvent.setup();
    await renderRichPlayer();
    await user.click(await screen.findByRole("button", { name }));
    expect(packShown()).toBe(image);
    expect(
      await screen.findByRole(
        "button",
        { name: "Tout révéler" },
        { timeout: 3000 },
      ),
    ).toBeInTheDocument();
  });

  it("ignore un toucher en trop à l'arrivée du résumé", async () => {
    const user = userEvent.setup();
    await renderRichPlayer();
    await user.click(
      await screen.findByRole("button", { name: "Ouvrir le booster" }),
    );
    await user.click(
      await screen.findByRole(
        "button",
        { name: "Tout révéler" },
        { timeout: 3000 },
      ),
    );
    // `inert` : ni le doigt ni le clavier n'atteignent le bouton, jsdom si.
    const again = await screen.findByRole("button", {
      name: /Ouvrir un autre/,
    });
    expect(again.closest("[inert]")).not.toBeNull();
    await waitFor(() => expect(again.closest("[inert]")).toBeNull());
  });

  it("revient au sachet général et l'explique si le serveur refuse", async () => {
    const user = userEvent.setup();
    await renderRichPlayer(true);
    await user.click(
      await screen.findByRole("button", { name: /Ouvrir le booster VIP/ }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(/échoué/);
    expect(packShown()).toBe("/boosters/general.webp");
  });
});
