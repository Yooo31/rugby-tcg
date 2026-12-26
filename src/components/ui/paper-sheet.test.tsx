import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PaperSheet } from "./paper-sheet";

describe("PaperSheet", () => {
  it("porte son titre, son contenu et son action, et se ferme au bouton", async () => {
    const onClose = vi.fn();
    render(
      <PaperSheet
        title="Missions"
        isOpen
        onClose={onClose}
        footer={<button>Tout récupérer</button>}
      >
        <p>Ouvrir 2 boosters</p>
      </PaperSheet>,
    );
    const sheet = screen.getByRole("dialog", { name: "Missions" });
    expect(sheet).toHaveAttribute("open");
    expect(sheet).toHaveTextContent("Ouvrir 2 boosters");
    expect(
      screen.getByRole("button", { name: "Tout récupérer" }),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Fermer" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("ne garde rien dans la page une fois fermé", () => {
    render(
      <PaperSheet title="Missions" isOpen={false} onClose={vi.fn()}>
        <p>Ouvrir 2 boosters</p>
      </PaperSheet>,
    );
    expect(screen.queryByText("Ouvrir 2 boosters")).not.toBeInTheDocument();
  });
});
