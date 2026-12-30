"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  use,
  useEffect,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AsyncButton } from "@/components/ui/async-button";
import { Button } from "@/components/ui/button";
import { PaperSheet } from "@/components/ui/paper-sheet";
import { useIsDialogOpen } from "@/components/ui/use-modal-dialog";
import { gainText, RewardLabel } from "@/components/ui/reward";
import type { WelcomeMissionId, WelcomeMissionProgress } from "@/domain";
import { useGame, type ReadyGame } from "@/features/game";
import {
  InstallAppCard,
  InstallSteps,
  useInstallMode,
} from "@/features/install";
import { canEnablePush, NotificationsToggle } from "@/features/notifications";
import { deviceKey } from "@/lib/device-storage";
import {
  closePrompt,
  isPromptClosed,
  leavePrompt,
  resumePrompt,
} from "../lib/closed-prompt";
import {
  promptedMission,
  welcomeSignal,
  type PromptDevice,
} from "../lib/welcome-prompt";
import { KeepFocus } from "./RewardPanel";

/** Rouvre la popin d'une mission, depuis le panneau Missions. */
const OpenPromptContext = createContext<(missionId: WelcomeMissionId) => void>(
  () => undefined,
);

export const useOpenWelcomePrompt = () => use(OpenPromptContext);

/** La popin ne s'ouvre d'elle-même que là où le joueur arrive. */
const HOME_PATH = "/";

const closedKey = (
  username: string,
  { mission, status }: WelcomeMissionProgress,
) => deviceKey(`popin:${mission.id}:${status}`, username);

/**
 * Missions proposées sur téléphone : ajouter le jeu à l'écran d'accueil, puis
 * activer les notifications. Prévient le serveur de ce que l'appareil permet,
 * et ouvre la popin quand le joueur arrive sur l'écran Boosters.
 */
export function WelcomePromptProvider({
  isBusy,
  children,
}: {
  /** Une ouverture de booster se joue : la popin attend son tour. */
  readonly isBusy: boolean;
  readonly children: ReactNode;
}) {
  const game = useGame();
  const [asked, setAsked] = useState<WelcomeMissionId | null>(null);
  const player =
    game.status === "ready" && game.username !== null ? game : null;

  return (
    <OpenPromptContext value={setAsked}>
      {children}
      {player ? (
        <WelcomePrompt
          game={player}
          username={player.username ?? ""}
          asked={asked}
          isBusy={isBusy}
          onClose={() => setAsked(null)}
        />
      ) : null}
    </OpenPromptContext>
  );
}

function WelcomePrompt({
  game,
  username,
  asked,
  isBusy,
  onClose,
}: {
  readonly game: ReadyGame;
  readonly username: string;
  /** Mission touchée dans le panneau : elle s'ouvre partout, à tout moment. */
  readonly asked: WelcomeMissionId | null;
  readonly isBusy: boolean;
  readonly onClose: () => void;
}) {
  const own = useOwnPrompt(game, username, isBusy);
  const requested =
    game.welcomeMissions.find(({ mission }) => mission.id === asked) ?? null;
  const entry = requested ?? own.entry;
  const close = () => {
    own.close();
    onClose();
  };

  return (
    <PaperSheet
      title={entry?.mission.title ?? ""}
      isOpen={entry !== null && entry.status !== "claimed"}
      onClose={close}
      opensItself
      footer={
        entry?.status === "claimable" ? (
          <ClaimPrompt game={game} entry={entry} onDone={onClose} />
        ) : (
          <Button variant="secondary" block onClick={close}>
            Plus tard
          </Button>
        )
      }
    >
      {entry ? (
        <KeepFocus watched={`${entry.mission.id}:${entry.status}`}>
          <PromptBody game={game} entry={entry} />
        </KeepFocus>
      ) : null}
    </PaperSheet>
  );
}

/** La mission que la popin montre d'elle-même, et de quoi la fermer. */
function useOwnPrompt(game: ReadyGame, username: string, isBusy: boolean) {
  const { mode, guide, isStandalone } = useInstallMode();
  const pathname = usePathname();
  const isDialogOpen = useIsDialogOpen();
  const [, redraw] = useReducer((count: number) => count + 1, 0);
  const device: PromptDevice = {
    isPhone: guide !== null,
    isStandalone,
    canNotify: mode !== null && canEnablePush(),
  };
  useWelcomeSignal(game, device);

  const entry = promptedMission(game, device);
  const key = entry ? closedKey(username, entry) : null;
  useEffect(() => {
    if (key === null) return;
    resumePrompt(key);
    const follow = () => {
      if (document.visibilityState === "hidden") {
        leavePrompt(key);
        return;
      }
      resumePrompt(key);
      redraw();
    };
    document.addEventListener("visibilitychange", follow);
    return () => document.removeEventListener("visibilitychange", follow);
  }, [key]);

  const isHidden =
    isBusy ||
    isDialogOpen ||
    pathname !== HOME_PATH ||
    key === null ||
    isPromptClosed(key);
  return {
    entry: isHidden ? null : entry,
    close: () => {
      if (!key) return;
      closePrompt(key);
      redraw();
    },
  };
}

/**
 * Envoie chaque signal une fois par page : le serveur ignore les répétitions.
 * Un envoi raté repart quand le réseau, ou le joueur, revient.
 */
function useWelcomeSignal(game: ReadyGame, device: PromptDevice) {
  const signal = welcomeSignal(game, device);
  const sent = useRef(new Set<typeof signal>());
  const { proposeWelcomeMission, completeInstallMission } = game;

  useEffect(() => {
    if (signal === null) return;
    const send = () => {
      if (document.visibilityState === "hidden" || sent.current.has(signal))
        return;
      sent.current.add(signal);
      const request =
        signal === "installed"
          ? completeInstallMission()
          : proposeWelcomeMission(signal);
      // Rien à dire au joueur : il n'a rien demandé.
      request.catch(() => sent.current.delete(signal));
    };
    send();
    window.addEventListener("online", send);
    document.addEventListener("visibilitychange", send);
    return () => {
      window.removeEventListener("online", send);
      document.removeEventListener("visibilitychange", send);
    };
  }, [signal, proposeWelcomeMission, completeInstallMission]);
}

function ClaimPrompt({
  game,
  entry: { mission },
  onDone,
}: {
  readonly game: ReadyGame;
  readonly entry: WelcomeMissionProgress;
  readonly onDone: () => void;
}) {
  return (
    <AsyncButton
      size="lg"
      block
      onAction={async () => {
        await game.claimReward({ type: "welcome", missionId: mission.id });
        onDone();
      }}
      pendingLabel="Récupération…"
      doneSound="reward"
      doneMessage={`Récupéré : ${gainText(mission.reward)}`}
    >
      Récupérer
    </AsyncButton>
  );
}

function PromptBody({
  game,
  entry: { mission, status },
}: {
  readonly game: ReadyGame;
  readonly entry: WelcomeMissionProgress;
}) {
  const reward = (
    <p className="bg-paper-tile flex items-center justify-between gap-3 rounded-2xl px-4 py-3">
      <span className="font-bold">Récompense</span>
      <RewardLabel reward={mission.reward} className="text-ink text-lg" />
    </p>
  );
  return (
    <div className="flex flex-col gap-4">
      {reward}
      {status === "claimable" ? (
        <p className="text-pretty">C&apos;est fait, merci&nbsp;!</p>
      ) : mission.id === "notifications" ? (
        <NotificationsToggle
          onSubscribed={game.refresh}
          installHelp={<InstallAppCard />}
        />
      ) : (
        <InstallBody />
      )}
    </div>
  );
}

/** Le bouton du navigateur quand il existe, sinon la marche à suivre. */
function InstallBody() {
  const { mode, guide, install } = useInstallMode();
  if (guide === null)
    return (
      <p className="text-ink-muted text-pretty">
        Ouvrez Rugby TCG sur votre téléphone, avec le même compte : le jeu vous
        y guidera.
      </p>
    );
  if (mode === "installed")
    return (
      <p className="text-ink-muted text-pretty">
        Rugby TCG arrive sur votre écran d&apos;accueil. Ouvrez-le depuis son
        icône pour recevoir votre récompense.
      </p>
    );
  return (
    <>
      <p className="text-ink-muted text-pretty">
        Le jeu en plein écran, sans passer par le navigateur.
      </p>
      {mode === "prompt" ? (
        <Button size="lg" block onClick={() => void install()}>
          Ajouter maintenant
        </Button>
      ) : (
        <>
          <InstallSteps guide={guide} />
          <p className="text-ink-muted text-sm text-pretty">
            Déjà ajouté&nbsp;? Ouvrez-le depuis son icône.
          </p>
        </>
      )}
    </>
  );
}
