import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { makeClub } from "@/test/fixtures";
import { BoosterReveal } from "./BoosterReveal";

const club = makeClub({ id: "pau", name: "Section Paloise" });
const clubsById = new Map([[club.id, club]]);
const cards = [
  { clubId: "pau", rarity: "rare", isNewClub: true, isNewCard: true },
] as const;

/** Retourne la carte du dessus et attend sa face. */
async function turnCard(
  user: ReturnType<typeof userEvent.setup>,
  next: "Carte suivante" | "Voir le résumé",
) {
  await user.click(screen.getByRole("button", { name: "Retourner la carte" }));
  return screen.findByRole("button", { name: next }, { timeout: 4000 });
}

describe("BoosterReveal", () => {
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
    const next = await turnCard(user, "Carte suivante");
    expect(
      screen.getByRole("article", { name: /Section Paloise.*carte rare/ }),
    ).toBeInTheDocument();

    await user.click(next);
    const summary = await turnCard(user, "Voir le résumé");
    expect(
      await screen.findByRole("article", {
        name: "Équipe de France, carte spéciale",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Carte spéciale !")).toBeInTheDocument();
    expect(screen.getByText(/cent mille/)).toBeInTheDocument();

    await user.click(summary);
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
    await user.click(await turnCard(user, "Carte suivante"));
    await turnCard(user, "Voir le résumé");
    expect(
      await screen.findByText(/un exemplaire de plus/),
    ).toBeInTheDocument();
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
    await user.click(await turnCard(user, "Carte suivante"));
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
    await screen.findByRole("button", { name: "Voir le résumé" });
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
    await turnCard(user, "Voir le résumé");
  });
});
