import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type ComponentProps } from "react";
import { AppShell } from "./AppShell";

const pathname = vi.hoisted(() => ({ current: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));
vi.mock("next/link", () => ({
  default: ({ href, onClick, children, ...props }: ComponentProps<"a">) => (
    <a
      href={href}
      {...props}
      onClick={(event) => {
        event.preventDefault();
        onClick?.(event);
      }}
    >
      {children}
    </a>
  ),
}));

/** Écran factice qui garde un état, comme le récapitulatif d'un booster. */
function Counter() {
  const [count, setCount] = useState(0);
  return (
    <button type="button" onClick={() => setCount(count + 1)}>
      Compteur {count}
    </button>
  );
}

function renderAt(path: string, boosters = 0, newCards = 0) {
  pathname.current = path;
  render(
    <AppShell
      boosters={boosters}
      clubNews={{ count: newCards, text: "3 nouvelles cartes" }}
      hud={<p>Solde</p>}
    >
      <Counter />
    </AppShell>,
  );
}

const tabs = () => within(screen.getByRole("navigation")).getAllByRole("link");

describe("AppShell, onglets", () => {
  it("en montre trois, Boosters au centre et à la racine", () => {
    renderAt("/", 5);
    expect(
      tabs().map((tab) => [tab.textContent, tab.getAttribute("href")]),
    ).toEqual([
      ["Le Tour", "/tour"],
      ["Boosters 5 à ouvrir", "/"],
      ["Mon club", "/club"],
    ]);
  });

  it.each([
    ["/", "Boosters", "page"],
    ["/tour", "Le Tour", "page"],
    ["/club", "Mon club", "page"],
    // Ce que l'on ouvre depuis Mon club en fait partie, sans être sa page.
    ["/classement", "Mon club", "true"],
    ["/compte/mot-de-passe", "Mon club", "true"],
  ])("sur %s, annonce %s", (path, name, current) => {
    renderAt(path);
    const active = tabs().filter((tab) => tab.hasAttribute("aria-current"));
    expect(active).toHaveLength(1);
    expect(active[0]).toHaveAccessibleName(name);
    expect(active[0]).toHaveAttribute("aria-current", current);
  });

  it("compte les nouvelles cartes sur Mon club", () => {
    renderAt("/", 0, 3);
    expect(tabs()[2]).toHaveAccessibleName("Mon club 3 nouvelles cartes");
  });

  it("laisse tout l'écran au classeur", () => {
    renderAt("/classeur/france");
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.queryByText("Solde")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Compteur 0" }),
    ).toBeInTheDocument();
  });
});

describe("AppShell, retour à l'onglet", () => {
  it.each([
    ["remet l'écran à zéro quand on touche l'onglet déjà ouvert", 1, 0],
    ["garde l'écran quand on touche un autre onglet", 0, 1],
  ])("%s", async (_title, tab, expected) => {
    const user = userEvent.setup();
    renderAt("/");
    await user.click(screen.getByRole("button", { name: "Compteur 0" }));
    await user.click(tabs()[tab]!);
    expect(
      screen.getByRole("button", { name: `Compteur ${expected}` }),
    ).toBeInTheDocument();
  });
});
