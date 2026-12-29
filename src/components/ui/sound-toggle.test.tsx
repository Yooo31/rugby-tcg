import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { isMuted } from "@/lib/sounds";
import { SoundButton, SoundToggle } from "./sound-toggle";

describe("réglage du son", () => {
  beforeEach(() => window.localStorage.clear());

  it("coupe et remet le son, partout où il se règle", async () => {
    const user = userEvent.setup();
    render(
      <>
        <SoundToggle />
        <SoundButton />
      </>,
    );
    const [first] = screen.getAllByRole("button", { name: "Couper le son" });
    await user.click(first!);
    expect(isMuted()).toBe(true);
    const back = screen.getAllByRole("button", { name: "Remettre le son" });
    expect(back).toHaveLength(2);
    await user.click(back[1]!);
    expect(isMuted()).toBe(false);
  });
});
