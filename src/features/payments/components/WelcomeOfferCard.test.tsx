import { render, screen } from "@testing-library/react";
import { WelcomeOfferCard } from "./WelcomeOfferCard";
import { WelcomeOfferLink } from "./WelcomeOfferLink";

describe("WelcomeOfferCard", () => {
  it("propose l'offre tant qu'elle n'a pas été prise", () => {
    const { rerender } = render(<WelcomeOfferCard isAvailable />);
    expect(
      screen.getByRole("heading", { name: "Offre de bienvenue" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: /Acheter Offre de bienvenue : 500 lingots et 7 jours de VIP/,
      }),
    ).toBeInTheDocument();
    rerender(<WelcomeOfferCard isAvailable={false} />);
    expect(
      screen.queryByRole("heading", { name: "Offre de bienvenue" }),
    ).not.toBeInTheDocument();
  });
});

describe("WelcomeOfferLink", () => {
  it("mène à la boutique tant que l'offre n'a pas été prise", () => {
    const { rerender } = render(<WelcomeOfferLink isAvailable />);
    expect(
      screen.getByRole("link", { name: /^Offre de bienvenue, 2,99\s€$/ }),
    ).toHaveAttribute("href", "/boutique");
    rerender(<WelcomeOfferLink isAvailable={false} />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
