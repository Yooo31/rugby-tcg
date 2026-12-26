import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToastProvider } from "@/components/ui/toast";
import { createInMemoryRepositories, type Repositories } from "@/data";
import { DEFAULT_EQUIPPED, type PlayerSnapshot } from "@/domain";
import { gameErrorMessage, GameProvider } from "@/features/game";
import { createSeededRng } from "@/lib/rng";
import { BinderAlbumScreen } from "./BinderAlbumScreen";

/** Album de 160 clubs : le plus long du jeu après la France. */
const LONG_ALBUM = "division-federale3";

async function player(
  change: (snapshot: PlayerSnapshot, repositories: Repositories) => object,
): Promise<Repositories> {
  const repositories = createInMemoryRepositories(createSeededRng(3));
  const named = await repositories.player.setUsername("Testeur");
  const snapshot = { ...named, ...change(named, repositories) };
  return {
    ...repositories,
    player: { ...repositories.player, get: async () => snapshot },
  };
}

function renderAlbum(repositories: Repositories, albumId: string) {
  render(
    <GameProvider repositories={repositories}>
      <ToastProvider describeError={gameErrorMessage}>
        <BinderAlbumScreen albumId={albumId} />
      </ToastProvider>
    </GameProvider>,
  );
}

/** Joueur qui possède tout le Top 14 (14 clubs, donc deux pages). */
async function top14Complete(): Promise<Repositories> {
  const clubs = await createInMemoryRepositories().clubs.list();
  return player(() => ({
    collection: clubs
      .filter(({ division }) => division === "top14")
      .map(({ id }) => ({
        clubId: id,
        rarity: "rare" as const,
        count: 1,
        firstObtainedAt: "2026-12-01T10:00:00.000Z",
      })),
  }));
}

const shownPage = () => screen.getByText(/^Page \d+ sur \d+$/).textContent;

afterEach(() => window.localStorage.clear());

describe("BinderAlbumScreen", () => {
  it("ne monte que les pages voisines d'un album de 160 clubs", async () => {
    renderAlbum(await player(() => ({})), LONG_ALBUM);
    expect(await screen.findByText("Page 1 sur 18")).toBeInTheDocument();
    const mounted = () =>
      screen.getAllByRole("article", { hidden: true }).length;
    expect(mounted()).toBe(2 * 9);
    await userEvent.click(
      screen.getByRole("button", { name: "Page suivante" }),
    );
    expect(shownPage()).toBe("Page 2 sur 18");
    expect(mounted()).toBe(3 * 9);
  });

  it("tourne les pages aux boutons, au clavier et au doigt, sans dépasser", async () => {
    renderAlbum(await player(() => ({})), "division-top14");
    const previous = await screen.findByRole("button", {
      name: "Page précédente",
    });
    expect(previous).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(previous);
    expect(shownPage()).toBe("Page 1 sur 2");

    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(shownPage()).toBe("Page 2 sur 2");
    await userEvent.keyboard("{ArrowLeft}");
    expect(shownPage()).toBe("Page 1 sur 2");

    const page = screen.getByRole("list", { name: "Page 1" });
    const swipe = (toX: number, toY: number) => {
      fireEvent.pointerDown(page, { clientX: 200, clientY: 200 });
      fireEvent.pointerUp(page, { clientX: toX, clientY: toY });
    };
    swipe(190, 60);
    expect(shownPage()).toBe("Page 1 sur 2");
    swipe(100, 210);
    expect(shownPage()).toBe("Page 2 sur 2");
  });

  it("n'affiche que les manquants à la demande, depuis la première page", async () => {
    const clubs = await createInMemoryRepositories().clubs.list();
    const [owned] = clubs.filter(({ division }) => division === "top14");
    renderAlbum(
      await player(() => ({
        collection: [
          {
            clubId: owned!.id,
            rarity: "epic",
            count: 1,
            firstObtainedAt: "2026-12-01T10:00:00.000Z",
          },
        ],
      })),
      "division-top14",
    );
    const toggle = await screen.findByRole("button", { name: "Manquants" });
    expect(
      screen.getByRole("heading", { name: /^Top 14 1 sur 14/ }),
    ).toBeInTheDocument();
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(shownPage()).toBe("Page 1 sur 2");
    expect(
      screen.queryAllByRole("article", {
        name: /, carte épique/,
        hidden: true,
      }),
    ).toHaveLength(0);
  });

  it("annonce ce que rapporte l'album, puis le donne une fois terminé", async () => {
    renderAlbum(await player(() => ({})), "division-top14");
    expect(
      await screen.findByText(/^Album complet : \+70 lingots et 1 booster/),
    ).toBeInTheDocument();
  });

  it("laisse prendre la récompense d'un album terminé, sur place", async () => {
    const repositories = await top14Complete();
    const claim = vi
      .spyOn(repositories.player, "claimAlbumReward")
      .mockImplementation(async (albumId) => ({
        ...(await repositories.player.get()),
        claimedAlbumIds: [albumId],
      }));
    renderAlbum(repositories, "division-top14");
    await userEvent.click(
      await screen.findByRole("button", { name: /^Prendre la récompense/ }),
    );
    expect(claim).toHaveBeenCalledWith("division-top14");
    expect(await screen.findByText("Récompense récupérée")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Manquants" }),
    ).not.toBeInTheDocument();
  });

  it.each([
    ["theme-sunset", "theme-sunset"],
    ["theme-night", null],
  ] as const)("avec le thème %s, habille le titre", async (theme, expected) => {
    renderAlbum(
      await player(({ cosmetics }) => ({
        cosmetics: {
          ...cosmetics,
          equipped: { ...DEFAULT_EQUIPPED, "album-theme": theme },
        },
      })),
      "france",
    );
    const title = await screen.findByRole("heading", { level: 1 });
    expect(
      title.closest("[data-album-theme]")?.getAttribute("data-album-theme") ??
        null,
    ).toBe(expected);
  });

  it("explique un album inconnu", async () => {
    renderAlbum(await player(() => ({})), "inconnu");
    expect(await screen.findByText("Album introuvable")).toBeInTheDocument();
    expect(
      within(document.body).getByRole("link", { name: "Ouvrir le classeur" }),
    ).toHaveAttribute("href", "/classeur");
  });
});
