import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { startCheckout } from "../server/actions";
import { CheckoutButton } from "./CheckoutButton";

describe("CheckoutButton", () => {
  it("dit le prix réduit et le prix barré pendant une promotion", () => {
    render(
      <CheckoutButton
        product={{ kind: "ingots", id: "bag" }}
        promotion={{ percentOff: 20 }}
      />,
    );
    expect(
      screen.getByRole("button", {
        name: /^Acheter 700 lingots pour 4,79\s€ au lieu de 5,99\s€$/,
      }),
    ).toBeInTheDocument();
  });

  it("exige la renonciation avant d'ouvrir le paiement, et dit pourquoi il échoue", async () => {
    const user = userEvent.setup();
    render(<CheckoutButton product={{ kind: "vip", id: "vip-month" }} />);
    await user.click(
      screen.getByRole("button", { name: /Acheter Pass VIP, un mois/ }),
    );
    const dialog = screen.getByRole("dialog", {
      name: "Acheter : Pass VIP, un mois",
    });
    const pay = within(dialog).getByRole("button", { name: /^Payer/ });
    expect(pay).toBeDisabled();

    await user.click(
      within(dialog).getByLabelText(/je renonce à mon droit de rétractation/),
    );
    await user.click(pay);
    expect(startCheckout).toHaveBeenCalledWith(
      { kind: "vip", id: "vip-month" },
      true,
    );
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Le paiement n'est pas disponible pour le moment.",
    );
  });

  it("redemande la renonciation à chaque ouverture", async () => {
    const user = userEvent.setup();
    render(<CheckoutButton product={{ kind: "vip", id: "vip-month" }} />);
    const reopen = () =>
      user.click(screen.getByRole("button", { name: /^Acheter Pass VIP/ }));
    await reopen();
    await user.click(screen.getByRole("checkbox"));
    expect(screen.getByRole("checkbox")).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Fermer" }));
    await reopen();
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect(screen.getByRole("button", { name: /^Payer/ })).toBeDisabled();
  });

  it("débloque le bouton quand le joueur revient de Stripe par « Précédent »", async () => {
    const user = userEvent.setup();
    vi.mocked(startCheckout).mockResolvedValueOnce({
      ok: true,
      url: "https://checkout.stripe.com/c/pay/cs_test_1",
    });
    const assign = vi.fn();
    vi.spyOn(window, "location", "get").mockReturnValue({
      ...window.location,
      assign,
    });
    render(<CheckoutButton product={{ kind: "ingots", id: "bag" }} />);
    await user.click(
      screen.getByRole("button", { name: /Acheter 700 lingots/ }),
    );
    const dialog = screen.getByRole("dialog", {
      name: "Acheter : 700 lingots",
    });
    await user.click(
      within(dialog).getByLabelText(/je renonce à mon droit de rétractation/),
    );
    await user.click(within(dialog).getByRole("button", { name: /^Payer/ }));
    expect(assign).toHaveBeenCalledWith(
      "https://checkout.stripe.com/c/pay/cs_test_1",
    );
    expect(
      within(dialog).getByRole("button", { name: "Ouverture du paiement…" }),
    ).toBeDisabled();

    const restored = new Event("pageshow") as PageTransitionEvent;
    Object.defineProperty(restored, "persisted", { value: true });
    act(() => {
      window.dispatchEvent(restored);
    });
    expect(
      within(dialog).getByRole("button", { name: /^Payer/ }),
    ).toBeEnabled();
  });
});
