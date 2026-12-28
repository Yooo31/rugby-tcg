import { render, screen } from "@testing-library/react";
import { RARITIES } from "@/domain";
import { makeClub } from "@/test/fixtures";
import { CardSlot, ClubCard, RecentForm, SpecialCard } from "./ClubCard";

const club = makeClub({
  id: "stade-toulousain",
  name: "Stade Toulousain",
  city: "Toulouse",
  division: "top14",
  recentResults: ["W", "W", "L"],
});

describe("ClubCard", () => {
  it("présente le club, sa division et sa puissance, sans la forme", () => {
    render(<ClubCard club={club} rarity="common" />);

    expect(
      screen.getByRole("heading", { name: "Stade Toulousain" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Top 14")).toBeInTheDocument();
    expect(screen.getByText("Toulouse · Haute-Garonne")).toBeInTheDocument();
    expect(screen.getByText("87")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it.each(RARITIES)(
    "affiche la rareté $label sans changer la puissance",
    ({ id, label }) => {
      render(<ClubCard club={club} rarity={id} />);

      const card = screen.getByRole("article");
      expect(card).toHaveAttribute("data-rarity", id);
      expect(card).toHaveAccessibleName(
        `Stade Toulousain, Top 14, puissance 87, carte ${label.toLowerCase()}`,
      );
    },
  );
});

describe("RecentForm", () => {
  it("lit les derniers résultats", () => {
    render(<RecentForm results={["W", "D", "L"]} />);
    expect(
      screen.getByRole("list", {
        name: "Forme récente : victoire, nul, défaite",
      }),
    ).toHaveTextContent("VND");
  });

  it("annonce l'absence de résultat", () => {
    render(<RecentForm results={[]} />);
    expect(
      screen.getByRole("list", { name: "Aucun résultat récent" }),
    ).toBeInTheDocument();
  });
});

describe("rareté sans la couleur", () => {
  it.each([
    ["common", 1],
    ["rare", 2],
    ["epic", 3],
    ["legendary", 4],
  ] as const)("une carte %s porte %i losange(s)", (rarity, count) => {
    render(<ClubCard club={club} rarity={rarity} />);
    expect(screen.getByTestId("rarity-pips").children).toHaveLength(count);
  });
});

describe("CardSlot", () => {
  it("annonce une carte manquante", () => {
    render(<CardSlot club={club} />);
    expect(
      screen.getByRole("article", {
        name: "Stade Toulousain, carte manquante",
      }),
    ).toBeInTheDocument();
  });
});

describe("SpecialCard", () => {
  it("se présente comme une carte spéciale, sans puissance ni division", () => {
    render(<SpecialCard id="equipe-de-france" />);
    const card = screen.getByRole("article", {
      name: "Équipe de France, carte spéciale",
    });
    expect(card).toHaveAttribute("data-special", "equipe-de-france");
    expect(card).not.toHaveTextContent("Puissance");
    expect(
      screen.getByRole("heading", { name: "Équipe de France" }),
    ).toBeInTheDocument();
  });
});
