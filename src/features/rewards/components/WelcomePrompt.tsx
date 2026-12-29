"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  use,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AsyncButton } from "@/components/ui/async-button";
import { Button } from "@/components/ui/button";
import { PaperSheet } from "@/components/ui/paper-sheet";
import { gainText, RewardLabel } from "@/components/ui/reward";
import type { WelcomeMissionId, WelcomeMissionProgress } from "@/domain";
import { useGame, type ReadyGame } from "@/features/game";
import {
  InstallAppCard,
  InstallSteps,
  useInstallMode,
} from "@/features/install";
import { canEnablePush, NotificationsToggle } from "@/features/notifications";
import {
  promptedMission,
  welcomeSignal,
  type PromptDevice,
} from "../lib/welcome-prompt";

/** Rouvre la popin d'une mission, depuis le panneau Missions. */
const OpenPromptContext = createContext<(missionId: WelcomeMissionId) => void>(
  () => undefined,
);

export const useOpenWelcomePrompt = () => use(OpenPromptContext);

/** La popin ne s'ouvre d'elle-même que là où le joueur arrive. */
const HOME_PATH = "/";

const closedKey = (username: string, { mission, status }: Prompted) =>
  `rugby-tcg:popin:${mission.id}:${status}:${username}`;

type Prompted = Pick<WelcomeMissionProgress, "mission" | "status">;

/** Fermée pendant cette visite ? Elle revient à la prochaine ouverture du jeu. */
function wasClosed(key: string): boolean {
  try {
    return window.sessionStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

function rememberClosed(key: string): void {
  try {
    window.sessionStorage.setItem(key, "1");
  } catch {
    // Stockage refusé : l'état du composant suffit jusqu'au rechargement.
  }
}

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
      footer={
        entry?.status === "claimable" ? (
          <ClaimPrompt game={game} entry={entry} onDone={onClose} />
        ) : (
          <Button variant="secondary" size="lg" block onClick={close}>
            Plus tard
          </Button>
        )
      }
    >
      {entry ? <PromptBody game={game} entry={entry} /> : null}
    </PaperSheet>
  );
}

/** La mission que la popin montre d'elle-même, et de quoi la fermer. */
function useOwnPrompt(game: ReadyGame, username: string, isBusy: boolean) {
  const { mode, guide, isStandalone } = useInstallMode();
  const pathname = usePathname();
  const [closed, setClosed] = useState<readonly string[]>([]);
  const device: PromptDevice = {
    isPhone: guide !== null,
    isStandalone,
    canNotify: mode !== null && canEnablePush(),
  };
  useWelcomeSignal(game, device);

  const entry = promptedMission(game, device);
  const key = entry ? closedKey(username, entry) : null;
  const isHidden =
    isBusy ||
    pathname !== HOME_PATH ||
    key === null ||
    closed.includes(key) ||
    wasClosed(key);
  return {
    entry: isHidden ? null : entry,
    close: () => {
      if (!key) return;
      rememberClosed(key);
      setClosed((keys) => [...keys, key]);
    },
  };
}

/** Envoie chaque signal une fois par page : le serveur ignore les répétitions. */
function useWelcomeSignal(game: ReadyGame, device: PromptDevice) {
  const sent = useRef(new Set<string>());
  const signal = welcomeSignal(game, device);
  const key =
    signal?.type === "propose" ? signal.missionId : (signal?.type ?? null);
  const { proposeWelcomeMission, completeInstallMission } = game;

  useEffect(() => {
    if (key === null || sent.current.has(key)) return;
    sent.current.add(key);
    const send =
      key === "installed"
        ? completeInstallMission()
        : proposeWelcomeMission(
            key === "install" ? "install" : "notifications",
          );
    // Sans réseau, rien à dire au joueur : la prochaine ouverture recommence.
    send.catch(() => undefined);
  }, [key, proposeWelcomeMission, completeInstallMission]);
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
        C&apos;est ajouté&nbsp;! Ouvrez Rugby TCG depuis son icône pour recevoir
        votre récompense.
      </p>
    );
  return (
    <>
      <p className="text-ink-muted text-pretty">
        Le jeu en plein écran, à un geste de vos boosters.
      </p>
      {mode === "prompt" ? (
        <Button size="lg" block onClick={() => void install()}>
          Ajouter maintenant
        </Button>
      ) : (
        <InstallSteps guide={guide} />
      )}
    </>
  );
}
