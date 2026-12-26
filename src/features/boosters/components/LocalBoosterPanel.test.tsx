import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { makeClub } from "@/test/fixtures";
import { LocalBoosterPanel } from "./LocalBoosterPanel";

// 6 clubs en Haute-Garonne (Occitanie), 5 en Gironde (Nouvelle-Aquitaine).
const clubs = [
  ...Array.from({ length: 6 }, (_, index) =>
    makeClub({ id: `occ-${index}`, department: "31" }),
  ),
  ...Array.from({ length: 5 }, (_, index) =>
    makeClub({ id: `naq-${index}`, department: "33" }),
  ),
];

function renderPanel(ingots: number, onOpen = vi.fn()) {
  render(
    <LocalBoosterPanel
      clubs={clubs}
      ingots={ingots}
      disabled={false}
      onOpen={onOpen}
    />,
  );
  return onOpen;
}

describe("LocalBoosterPanel", () => {
  it("ouvre un booster de la région choisie", async () => {
    const user = userEvent.setup();
    const onOpen = renderPanel(300);
    await user.selectOptions(screen.getByLabelText("Région"), "naq");
    await user.click(
      screen.getByRole("button", { name: /Ouvrir un booster régional/ }),
    );
    expect(onOpen).toHaveBeenCalledWith({ kind: "region", id: "naq" });
  });

  it("ouvre un booster du département choisi, au prix départemental", async () => {
    const user = userEvent.setup();
    const onOpen = renderPanel(300);
    await user.click(screen.getByRole("button", { name: "Département" }));
    expect(screen.getByRole("button", { name: "Département" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await user.selectOptions(screen.getByLabelText("Département"), "33");
    await user.click(
      screen.getByRole("button", { name: /Ouvrir un booster départemental/ }),
    );
    expect(onOpen).toHaveBeenCalledWith({ kind: "department", id: "33" });
  });

  it("dit combien de lingots il faut quand il en manque", async () => {
    const user = userEvent.setup();
    renderPanel(170);
    expect(
      screen.getByRole("button", { name: /Ouvrir un booster régional/ }),
    ).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Département" }));
    expect(
      screen.getByRole("button", { name: /Ouvrir un booster départemental/ }),
    ).toBeDisabled();
    expect(screen.getByText("Il vous faut 200 lingots.")).toBeInTheDocument();
  });
});
