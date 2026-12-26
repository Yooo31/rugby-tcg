import { render, screen } from "@testing-library/react";
import { Gift } from "lucide-react";
import { RoundButton } from "./round-button";

describe("RoundButton", () => {
  it("dit combien d'éléments attendent, et se tait quand il n'y en a pas", () => {
    const { rerender } = render(
      <RoundButton icon={Gift} label="Récompenses" pending={5} />,
    );
    expect(
      screen.getByRole("button", { name: "Récompenses, 5 à récupérer" }),
    ).toHaveTextContent("5");

    rerender(<RoundButton icon={Gift} label="Récompenses" pending={0} />);
    expect(
      screen.getByRole("button", { name: "Récompenses" }),
    ).toHaveTextContent("");
  });
});
