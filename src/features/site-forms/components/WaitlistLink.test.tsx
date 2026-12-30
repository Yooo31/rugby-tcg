import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { confirmWaitlistAction } from "../server/actions";
import { WaitlistLink } from "./WaitlistLink";

vi.mock("../server/actions", () => ({
  confirmWaitlistAction: vi.fn(async () => "done"),
  leaveWaitlistByLinkAction: vi.fn(async () => "invalid"),
}));

it("attend un clic avant de confirmer", async () => {
  render(<WaitlistLink purpose="confirm" token="abc" />);
  expect(confirmWaitlistAction).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Je confirme" }));
  expect(
    await screen.findByRole("heading", { name: "C’est confirmé" }),
  ).toBeVisible();
});

it("explique quoi faire d'un lien abîmé", async () => {
  render(<WaitlistLink purpose="leave" token="" />);
  await userEvent.click(screen.getByRole("button", { name: "Me désinscrire" }));
  expect(await screen.findByRole("status")).toHaveTextContent(/incomplet/);
});
