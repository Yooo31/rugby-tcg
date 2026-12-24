import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { makeClub } from "@/test/fixtures";
import { RegionalBoosterPanel } from "./RegionalBoosterPanel";

const clubs = [
  ...Array.from({ length: 6 }, (_, index) =>
    makeClub({ id: `occ-${index}`, department: "31" }),
  ),
  ...Array.from({ length: 5 }, (_, index) =>
    makeClub({ id: `naq-${index}`, department: "33" }),
  ),
];

describe("RegionalBoosterPanel", () => {
  it("ouvre un booster de la région choisie", async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(
      <RegionalBoosterPanel
        clubs={clubs}
        ingots={300}
        disabled={false}
        onOpen={onOpen}
      />,
    );
    await user.selectOptions(screen.getByLabelText("Région"), "naq");
    await user.click(
      screen.getByRole("button", { name: /Ouvrir un booster régional/ }),
    );
    expect(onOpen).toHaveBeenCalledWith("naq");
  });

  it("dit combien de lingots il faut quand il en manque", () => {
    render(
      <RegionalBoosterPanel
        clubs={clubs}
        ingots={20}
        disabled={false}
        onOpen={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("button", { name: /Ouvrir un booster régional/ }),
    ).toBeDisabled();
    expect(screen.getByText("Il vous faut 150 lingots.")).toBeInTheDocument();
  });
});
