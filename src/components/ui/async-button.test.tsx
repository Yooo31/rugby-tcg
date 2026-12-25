import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AsyncButton } from "./async-button";
import { ToastProvider } from "./toast";

function renderButton(onAction: () => Promise<void>) {
  render(
    <ToastProvider describeError={() => "Pas assez de lingots."}>
      <AsyncButton
        onAction={onAction}
        pendingLabel="Paiement…"
        doneMessage="Paiement validé : +1 booster"
        aria-label="Acheter un booster"
      >
        100
      </AsyncButton>
    </ToastProvider>,
  );
}

describe("AsyncButton", () => {
  it("dit que le paiement est en cours, puis qu'il est validé", async () => {
    let settle = () => {};
    renderButton(() => new Promise<void>((resolve) => (settle = resolve)));
    await userEvent.click(
      screen.getByRole("button", { name: "Acheter un booster" }),
    );

    const pending = screen.getByRole("button", { name: "Paiement…" });
    // Le bouton garde le focus, mais ne paie pas deux fois.
    expect(pending).toHaveFocus();
    expect(pending).toHaveAttribute("aria-disabled", "true");
    expect(pending).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    await act(async () => settle());
    expect(screen.getByRole("status")).toHaveTextContent(
      "Paiement validé : +1 booster",
    );
    expect(
      screen.getByRole("button", { name: "Acheter un booster" }),
    ).toBeEnabled();
  });

  it("explique un refus et propose de réessayer", async () => {
    renderButton(() => Promise.reject(new Error("refus")));
    await userEvent.click(screen.getByRole("button"));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Pas assez de lingots.",
    );
    expect(screen.getByText("Réessayer")).toBeInTheDocument();
  });
});
