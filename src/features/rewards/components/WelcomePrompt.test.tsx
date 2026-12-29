// La clé publique est lue au chargement du module : à définir avant l'import.
vi.hoisted(() => {
  process.env["NEXT_PUBLIC_VAPID_PUBLIC_KEY"] = "clé-publique";
});
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { createInMemoryRepositories } from "@/data";
import { INSTALL_REWARD, type WelcomeLog } from "@/domain";
import { ToastProvider } from "@/components/ui/toast";
import { GameGate, GameProvider, type ReadyGame } from "@/features/game";
import { createSeededRng } from "@/lib/rng";
import { PanelButtons, type GamePanel } from "./PanelButtons";
import { WelcomePromptProvider } from "./WelcomePrompt";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 7) Chrome/140.0";
const INSTALL = "Ajouter le jeu à l'écran d'accueil";
const NOTIFICATIONS = "Activer les notifications";

function setDevice(userAgent: string, isStandalone = false) {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(userAgent);
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: isStandalone && query.includes("standalone"),
  }));
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
  pathname = "/";
});

function Panels({ game, isOpen }: { game: ReadyGame; isOpen: boolean }) {
  const [open, setOpen] = useState<GamePanel | null>(
    isOpen ? "missions" : null,
  );
  return <PanelButtons game={game} open={open} onOpenChange={setOpen} />;
}

const openMissions = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole("button", { name: /^Missions/ }));
  return screen.getByRole("list", { name: "Missions du jour" });
};

async function enter({
  openings = 1,
  welcomeMissions = { "first-booster": "claimed" },
  isBusy = false,
  panel = null,
  repositories = createInMemoryRepositories(createSeededRng(3), {
    welcomeMissions,
  }),
}: {
  openings?: number;
  welcomeMissions?: WelcomeLog;
  isBusy?: boolean;
  /** Panneau Missions, fermé d'abord (il s'ouvre au clic) ou déjà ouvert. */
  panel?: "fermé" | "ouvert" | null;
  repositories?: ReturnType<typeof createInMemoryRepositories>;
} = {}) {
  await repositories.player.setUsername("Testeur");
  for (let index = 0; index < openings; index += 1)
    await repositories.player.openBooster();
  const view = render(
    <GameProvider repositories={repositories}>
      <ToastProvider describeError={() => "Refus"}>
        <WelcomePromptProvider isBusy={isBusy}>
          <GameGate>
            {(game) => (
              <>
                <p>Prêt</p>
                {panel ? (
                  <Panels game={game} isOpen={panel === "ouvert"} />
                ) : null}
              </>
            )}
          </GameGate>
        </WelcomePromptProvider>
      </ToastProvider>
    </GameProvider>,
  );
  await screen.findByText("Prêt");
  return { player: repositories.player, view };
}

const marks = async (player: {
  get: () => Promise<{
    welcomeMissions: readonly {
      mission: { id: string };
      status: string;
      takesDailySlot: boolean;
    }[];
  }>;
}) =>
  (await player.get()).welcomeMissions
    .filter(({ takesDailySlot }) => takesDailySlot)
    .map(({ mission }) => mission.id);

describe("popin de l'écran d'accueil", () => {
  it("s'ouvre sur téléphone et prend la première place des missions du jour", async () => {
    setDevice(ANDROID);
    const { player } = await enter();
    const prompt = await screen.findByRole("dialog", { name: INSTALL });
    expect(prompt).toHaveTextContent(/Installer l'application/);
    expect(await marks(player)).toEqual(["install"]);
    expect((await player.get()).missions).toHaveLength(1);
  });

  it("se ferme pour cette visite, et se rouvre depuis la mission 1", async () => {
    const user = userEvent.setup();
    setDevice(ANDROID);
    await enter({ panel: "fermé" });
    const prompt = await screen.findByRole("dialog", { name: INSTALL });
    await user.click(within(prompt).getByRole("button", { name: "Plus tard" }));
    expect(
      screen.queryByRole("dialog", { name: INSTALL }),
    ).not.toBeInTheDocument();

    const missions = await openMissions(user);
    const [slot, ...others] = within(missions).getAllByRole("listitem");
    expect(slot).toHaveTextContent(INSTALL);
    expect(others).toHaveLength(1);
    await user.click(within(slot).getByRole("button"));
    expect(screen.getByRole("dialog", { name: INSTALL })).toBeInTheDocument();
  });

  it("revient à la prochaine ouverture du jeu", async () => {
    const user = userEvent.setup();
    setDevice(ANDROID);
    const { view } = await enter();
    await user.click(await screen.findByRole("button", { name: "Plus tard" }));
    view.unmount();
    // Même visite : elle reste fermée.
    const again = await enter({ welcomeMissions: { install: "proposed" } });
    expect(
      screen.queryByRole("dialog", { name: INSTALL }),
    ).not.toBeInTheDocument();
    again.view.unmount();
    window.sessionStorage.clear();
    await enter({ welcomeMissions: { install: "proposed" } });
    expect(
      await screen.findByRole("dialog", { name: INSTALL }),
    ).toBeInTheDocument();
  });

  it("revient aussi dans le même onglet, après une longue absence", async () => {
    const user = userEvent.setup();
    setDevice(ANDROID);
    await enter();
    await user.click(await screen.findByRole("button", { name: "Plus tard" }));
    const visibility = vi.spyOn(document, "visibilityState", "get");
    const clock = vi.spyOn(Date, "now");
    const change = (state: DocumentVisibilityState, now: number) =>
      act(async () => {
        visibility.mockReturnValue(state);
        clock.mockReturnValue(now);
        document.dispatchEvent(new Event("visibilitychange"));
      });
    const isShown = () =>
      screen.queryByRole("dialog", { name: INSTALL }) !== null;
    const minute = 60_000;
    await change("hidden", 0);
    await change("visible", minute);
    expect(isShown()).toBe(false);
    await change("hidden", 2 * minute);
    await change("visible", 60 * minute);
    expect(isShown()).toBe(true);
  });

  it("attend qu'une fenêtre ouverte par le joueur soit fermée", async () => {
    setDevice(ANDROID);
    await enter({ panel: "ouvert" });
    await act(async () => undefined);
    expect(
      screen.queryByRole("dialog", { name: INSTALL }),
    ).not.toBeInTheDocument();
  });

  it("renvoie au retour du réseau un signal qui n'est pas parti", async () => {
    setDevice(ANDROID);
    const repositories = createInMemoryRepositories(createSeededRng(3), {
      welcomeMissions: { "first-booster": "claimed" },
    });
    vi.spyOn(
      repositories.player,
      "proposeWelcomeMission",
    ).mockRejectedValueOnce(new Error("réseau"));
    await enter({ repositories });
    await act(async () => undefined);
    expect(
      screen.queryByRole("dialog", { name: INSTALL }),
    ).not.toBeInTheDocument();
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(
      await screen.findByRole("dialog", { name: INSTALL }),
    ).toBeInTheDocument();
  });

  it("installe d'un bouton quand le navigateur le permet", async () => {
    const user = userEvent.setup();
    setDevice(ANDROID);
    await enter();
    await screen.findByRole("dialog", { name: INSTALL });
    const prompt = vi.fn(async () => undefined);
    act(() => {
      window.dispatchEvent(
        Object.assign(new Event("beforeinstallprompt"), {
          prompt,
          userChoice: Promise.resolve({ outcome: "accepted" as const }),
        }),
      );
    });
    await user.click(
      screen.getByRole("button", { name: "Ajouter maintenant" }),
    );
    expect(prompt).toHaveBeenCalledOnce();
    // Android installe : ni bouton, ni marche à suivre à la main.
    expect(screen.getByRole("dialog", { name: INSTALL })).toHaveTextContent(
      /arrive sur votre écran d'accueil/,
    );
  });

  it.each([
    ["avant le premier booster", { openings: 0 }, "/"],
    ["pendant l'ouverture d'un booster", { isBusy: true }, "/"],
    ["sur un autre écran que l'accueil", {}, "/tour"],
  ])("attend son heure : %s", async (_, options, path) => {
    pathname = path;
    setDevice(ANDROID);
    await enter(options);
    await act(async () => undefined);
    expect(
      screen.queryByRole("dialog", { name: INSTALL }),
    ).not.toBeInTheDocument();
  });

  it("ne concerne pas un ordinateur", async () => {
    setDevice("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0");
    const { player } = await enter();
    await act(async () => undefined);
    expect(await marks(player)).toEqual([]);
    expect((await player.get()).missions).toHaveLength(2);
  });

  it("dit d'aller sur son téléphone quand on l'ouvre depuis un ordinateur", async () => {
    const user = userEvent.setup();
    setDevice("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0");
    await enter({ panel: "fermé", welcomeMissions: { install: "proposed" } });
    const missions = await openMissions(user);
    await user.click(within(missions).getAllByRole("button")[0]);
    expect(screen.getByRole("dialog", { name: INSTALL })).toHaveTextContent(
      /sur votre téléphone/,
    );
  });
});

describe("popin une fois le jeu installé", () => {
  it("donne les 100 lingots, puis passe aux notifications", async () => {
    const user = userEvent.setup();
    setDevice(ANDROID, true);
    vi.stubGlobal("PushManager", class {});
    vi.stubGlobal("Notification", { permission: "default" });
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: {
        ready: Promise.resolve({
          pushManager: { getSubscription: async () => null },
        }),
      },
    });
    const { player } = await enter({
      welcomeMissions: { "first-booster": "claimed", install: "proposed" },
    });
    const done = await screen.findByRole("dialog", { name: INSTALL });
    const before = (await player.get()).ingots;
    await user.click(
      await within(done).findByRole("button", { name: "Récupérer" }),
    );
    expect(
      await screen.findByRole("dialog", { name: NOTIFICATIONS }),
    ).toBeInTheDocument();
    expect((await player.get()).ingots).toBe(before + INSTALL_REWARD.ingots);
    await waitFor(async () =>
      expect(await marks(player)).toEqual(["notifications"]),
    );
    Reflect.deleteProperty(navigator, "serviceWorker");
  });
});
