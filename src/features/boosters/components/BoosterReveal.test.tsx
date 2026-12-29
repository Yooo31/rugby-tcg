import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { playSound } from "@/lib/sounds";
import { makeClub } from "@/test/fixtures";
import { BoosterReveal } from "./BoosterReveal";

const club = makeClub({ id: "pau", name: "Section Paloise" });
const clubsById = new Map([[club.id, club]]);
const cards = [
  { clubId: "pau", rarity: "rare", isNewClub: true, isNewCard: true },
] as const;

vi.mock("@/lib/sounds", () => ({ playSound: vi.fn(() => () => {}) }));

type User = ReturnType<typeof userEvent.setup>;

/** Touche le bouton principal : la carte (la première, puis chaque suivante) se retourne. */
async function touch(user: User, label = "Carte suivante") {
  await user.click(screen.getByRole("button", { name: label }));
}

/** La carte montre sa face : sa légende (rareté, nouveauté) est arrivée. */
const seeCaption = (text: string | RegExp) =>
  screen.findByText(text, { selector: "p" }, { timeout: 4000 });

describe("BoosterReveal", () => {
  it("fait sonner la plus belle carte seulement, quand on révèle tout", () => {
    const common = { ...cards[0], rarity: "common" } as const;
    render(
      <BoosterReveal
        cards={[common, ...cards]}
        clubsById={clubsById}
        onDone={vi.fn()}
        summary={() => null}
      />,
    );
    expect(vi.mocked(playSound).mock.calls.map(([name]) => name)).toEqual([
      "card",
      "rare",
    ]);
  });

  it("révèle la carte spéciale en dernier, après les clubs", async () => {
    const user = userEvent.setup();
    const onDone = vi.fn();
    render(
      <BoosterReveal
        cards={cards}
        special={{ id: "equipe-de-france", isNew: true }}
        clubsById={clubsById}
        onDone={onDone}
      />,
    );
    expect(
      screen.getByRole("list", { name: "Carte 1 sur 2" }),
    ).toBeInTheDocument();
    // De dos, rien ne trahit la carte.
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    await touch(user, "Retourner la carte");
    await seeCaption("Rare");
    expect(
      screen.getByRole("article", { name: /Section Paloise.*carte rare/ }),
    ).toBeInTheDocument();

    await touch(user);
    expect(
      await screen.findByRole("article", {
        name: "Équipe de France, carte spéciale",
      }),
    ).toBeInTheDocument();
    await seeCaption("Carte spéciale !");
    expect(screen.getByText(/cent mille/)).toBeInTheDocument();

    await touch(user, "Voir le résumé");
    expect(onDone).toHaveBeenCalled();
  });

  it("annonce un exemplaire de plus d'une carte spéciale déjà possédée", async () => {
    const user = userEvent.setup();
    render(
      <BoosterReveal
        cards={cards}
        special={{ id: "equipe-de-france", isNew: false }}
        clubsById={clubsById}
        onDone={vi.fn()}
      />,
    );
    await touch(user, "Retourner la carte");
    await seeCaption("Rare");
    await touch(user);
    await seeCaption(/un exemplaire de plus/);
  });

  it("garde devant la carte qui s'envole quand la suivante avance", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <BoosterReveal
        cards={[cards[0], { ...cards[0], rarity: "epic" }]}
        clubsById={clubsById}
        onDone={vi.fn()}
      />,
    );
    const orders = () =>
      [...container.querySelectorAll<HTMLElement>("[style*='z-index']")].map(
        ({ style }) => Number(style.zIndex),
      );
    const [leaving, next] = orders();
    expect(leaving).toBeGreaterThan(next);
    await touch(user, "Retourner la carte");
    await seeCaption("Rare");
    await touch(user);
    // La première est encore à l'écran, en train de partir.
    expect(orders()).toEqual([leaving, next]);
  });

  it("ignore un double toucher pendant que la carte se retourne", async () => {
    const user = userEvent.setup();
    const onDone = vi.fn();
    render(
      <BoosterReveal cards={cards} clubsById={clubsById} onDone={onDone} />,
    );
    await user.dblClick(
      screen.getByRole("button", { name: "Retourner la carte" }),
    );
    expect(onDone).not.toHaveBeenCalled();
    await seeCaption("Rare");
  });

  it("retourne chaque carte suivante d'une seule touche, sans en manquer une", async () => {
    const user = userEvent.setup();
    const onDone = vi.fn();
    render(
      <BoosterReveal
        cards={[cards[0], { ...cards[0], rarity: "epic" }]}
        clubsById={clubsById}
        onDone={onDone}
      />,
    );
    await touch(user, "Retourner la carte");
    await seeCaption("Rare");
    // Un double toucher : une seule carte avance, et elle se retourne seule.
    await user.dblClick(screen.getByRole("button", { name: "Carte suivante" }));
    expect(
      screen.getByRole("list", { name: "Carte 2 sur 2" }),
    ).toBeInTheDocument();
    await seeCaption("Épique");
    expect(onDone).not.toHaveBeenCalled();
  });

  it("finit de retourner la carte avant de tout révéler", async () => {
    const user = userEvent.setup();
    const onDone = vi.fn();
    render(
      <BoosterReveal
        cards={[cards[0], cards[0]]}
        clubsById={clubsById}
        onDone={onDone}
      />,
    );
    await user.click(
      screen.getByRole("button", { name: "Retourner la carte" }),
    );
    await user.click(screen.getByRole("button", { name: "Tout révéler" }));
    expect(onDone).not.toHaveBeenCalled();
    await waitFor(() => expect(onDone).toHaveBeenCalledOnce(), {
      timeout: 4000,
    });
  });

  it("s'en tient aux clubs sans carte spéciale", async () => {
    const user = userEvent.setup();
    render(
      <BoosterReveal cards={cards} clubsById={clubsById} onDone={vi.fn()} />,
    );
    expect(
      screen.getByRole("list", { name: "Carte 1 sur 1" }),
    ).toBeInTheDocument();
    await touch(user, "Retourner la carte");
    await seeCaption("Rare");
  });
});
