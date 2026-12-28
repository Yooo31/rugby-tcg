import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppShell } from "./AppShell";
import { BackButton } from "./BackButton";

const pathname = vi.hoisted(() => ({ current: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));

/** Le joueur arrive par `first`, puis passe d'écran en écran. */
function visit(first: string, ...next: string[]) {
  const shell = () => (
    <AppShell>
      <BackButton fallback="/club" />
    </AppShell>
  );
  pathname.current = first;
  const { rerender } = render(shell());
  for (const path of next) {
    pathname.current = path;
    rerender(shell());
  }
}

const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
beforeEach(() => back.mockClear());
const fallback = () =>
  screen.queryByRole("link", { name: "Retour à Mon club" });

describe("BackButton", () => {
  it("ramène d'où l'on vient, dans l'historique", async () => {
    visit("/tour", "/classeur/region-bre");
    await userEvent.click(screen.getByRole("button", { name: "Retour" }));
    expect(back).toHaveBeenCalledOnce();
  });

  it("à l'arrivée sur la page, mène à l'écran prévu", () => {
    visit("/classement");
    expect(fallback()).toHaveAttribute("href", "/club");
  });

  it("changer d'album remplace l'adresse : aucun écran du jeu avant lui", () => {
    visit("/classeur", "/classeur/region-bre");
    expect(fallback()).toBeInTheDocument();
  });

  it("revenu à l'écran d'arrivée, ne quitte pas le jeu", () => {
    visit("/classement", "/boutique", "/classement");
    expect(fallback()).toBeInTheDocument();
  });
});
