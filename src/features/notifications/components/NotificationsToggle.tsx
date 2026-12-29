"use client";

import { Bell, BellOff } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { PendingLabel } from "@/components/ui/pending-label";
import { useToast } from "@/components/ui/toast";
import { isOpenedFromIcon } from "@/lib/device";
import {
  currentSubscription,
  deniedHelp,
  PUBLIC_KEY,
  pushSupport,
  subscribeDevice,
  type PushSupport,
} from "../lib/push";
import { subscribePush, unsubscribePush } from "../server/actions";

type State =
  | { readonly status: "loading" }
  | { readonly status: "unavailable"; readonly support: PushSupport }
  | { readonly status: "denied" }
  | { readonly status: "off" }
  | { readonly status: "on"; readonly endpoint: string };

/** État des notifications sur cet appareil, lu au chargement. */
async function detectState(): Promise<State> {
  const support = pushSupport();
  if (support !== "supported" || !PUBLIC_KEY)
    return { status: "unavailable", support };
  if (Notification.permission === "denied") return { status: "denied" };
  try {
    const subscription = await currentSubscription();
    return subscription
      ? { status: "on", endpoint: subscription.endpoint }
      : { status: "off" };
  } catch {
    return { status: "off" };
  }
}

/**
 * Activer ou couper les notifications de cet appareil. `onSubscribed` suit
 * chaque abonnement enregistré par le serveur (la mission de bienvenue est
 * alors réussie) ; s'il est donné, un abonnement déjà présent sur l'appareil
 * est renvoyé une fois au serveur, sans effet de plus s'il le connaît déjà.
 */
export function NotificationsToggle({
  onSubscribed,
  installHelp = null,
}: {
  readonly onSubscribed?: () => Promise<void>;
  /** Montré sous l'explication quand l'iPhone demande d'installer le jeu d'abord. */
  readonly installHelp?: ReactNode;
} = {}) {
  const toast = useToast();
  const [state, setState] = useState<State>({ status: "loading" });
  const [isPending, setIsPending] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  // Lu une fois au chargement : un rappel changé ensuite ne relance rien.
  const [initialOnSubscribed] = useState(() => onSubscribed);

  useEffect(() => {
    let isCurrent = true;
    detectState().then(async (detected) => {
      if (!isCurrent) return;
      setState(detected);
      if (detected.status !== "on" || !initialOnSubscribed) return;
      try {
        const subscription = await currentSubscription();
        if (subscription && (await subscribePush(subscription.toJSON())))
          await initialOnSubscribed();
      } catch {
        // Rien à dire au joueur : ses notifications marchent, la mission
        // sera validée au prochain passage.
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [initialOnSubscribed]);

  // De retour des réglages du téléphone : l'autorisation a pu changer.
  const isDenied = state.status === "denied";
  useEffect(() => {
    if (!isDenied) return;
    const recheck = () => {
      if (document.visibilityState === "visible")
        void detectState().then(setState);
    };
    document.addEventListener("visibilitychange", recheck);
    return () => document.removeEventListener("visibilitychange", recheck);
  }, [isDenied]);

  const enable = async () => {
    setIsPending(true);
    setHasFailed(false);
    try {
      const subscription = await subscribeDevice(PUBLIC_KEY);
      if (!subscription) {
        setState({
          status: Notification.permission === "denied" ? "denied" : "off",
        });
        return;
      }
      if (!(await subscribePush(subscription.toJSON())))
        throw new Error("Abonnement refusé par le serveur.");
      setState({ status: "on", endpoint: subscription.endpoint });
      await onSubscribed?.();
    } catch {
      setHasFailed(true);
    } finally {
      setIsPending(false);
    }
  };

  const disable = async () => {
    if (state.status !== "on") return;
    setIsPending(true);
    try {
      const subscription = await currentSubscription();
      await subscription?.unsubscribe();
      await unsubscribePush(state.endpoint);
      setState({ status: "off" });
    } catch (error) {
      toast.fail(error);
    } finally {
      setIsPending(false);
    }
  };

  if (state.status === "loading") return <div className="skeleton h-12" />;
  if (state.status === "unavailable")
    return (
      <div className="flex flex-col gap-3">
        <p className="text-ink-muted text-sm text-pretty">
          {state.support === "install-first"
            ? "Pour recevoir les notifications sur iPhone, ajoutez d'abord le jeu à l'écran d'accueil (Partager, puis « Sur l'écran d'accueil »)."
            : "Ce navigateur ne permet pas les notifications."}
        </p>
        {state.support === "install-first" ? installHelp : null}
      </div>
    );
  if (state.status === "denied")
    return (
      <p className="text-ink-muted text-sm text-pretty">
        {deniedHelp(navigator, isOpenedFromIcon())}
      </p>
    );

  return (
    <div className="flex flex-col gap-2">
      <p className="text-ink-muted text-sm text-pretty">
        Quand vos boosters gratuits sont prêts, et le soir si votre série va se
        perdre. Jamais entre 22 h et 8 h.
      </p>
      {state.status === "on" ? (
        <Button
          variant="secondary"
          onClick={disable}
          disabled={isPending}
          aria-busy={isPending}
          block
        >
          {isPending ? (
            <PendingLabel>Un instant…</PendingLabel>
          ) : (
            <>
              <BellOff aria-hidden className="size-5" />
              Couper les notifications
            </>
          )}
        </Button>
      ) : (
        <Button
          onClick={enable}
          disabled={isPending}
          aria-busy={isPending}
          block
        >
          {isPending ? (
            <PendingLabel>Activation…</PendingLabel>
          ) : (
            <>
              <Bell aria-hidden className="size-5" />
              {hasFailed ? "Réessayer" : "Activer les notifications"}
            </>
          )}
        </Button>
      )}
    </div>
  );
}
