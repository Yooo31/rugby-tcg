import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createInMemoryRepositories } from "@/data";
import { GameGate, GameProvider } from "@/features/game";
import {
  deviceKey,
  readDeviceValue,
  writeDeviceValue,
} from "@/lib/device-storage";
import { deleteAccount } from "../server/actions";
import { DeleteAccountForm } from "./DeleteAccountForm";

vi.mock("../server/actions", () => ({ deleteAccount: vi.fn() }));

const KEY = deviceKey("featured-card", "Testeur");

describe("DeleteAccountForm", () => {
  it("efface les réglages de l'appareil, seulement une fois le compte supprimé", async () => {
    const user = userEvent.setup();
    const replace = vi.fn();
    vi.spyOn(window, "location", "get").mockReturnValue({
      ...window.location,
      replace,
    });
    writeDeviceValue(KEY, "carte");
    const repositories = createInMemoryRepositories();
    await repositories.player.setUsername("Testeur");
    render(
      <GameProvider repositories={repositories}>
        <GameGate>{() => <DeleteAccountForm />}</GameGate>
      </GameProvider>,
    );
    await user.click(await screen.findByText("Supprimer mon compte"));
    const submit = () =>
      user.click(
        screen.getByRole("button", { name: "Supprimer définitivement" }),
      );

    vi.mocked(deleteAccount).mockResolvedValueOnce({ error: "Refusé." });
    await submit();
    await screen.findByRole("alert");
    expect(readDeviceValue(KEY)).toBe("carte");

    vi.mocked(deleteAccount).mockResolvedValueOnce({
      redirectTo: "/connexion?compte=supprime",
    });
    await submit();
    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(readDeviceValue(KEY)).toBeNull();
  });
});
