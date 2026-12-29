"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import {
  confirmWaitlistAction,
  leaveWaitlistByLinkAction,
} from "../server/actions";

const PUBLIC_SITE = "https://rugby-tcg.fr/";

const PURPOSES = {
  confirm: {
    action: confirmWaitlistAction,
    title: "Confirmer mon adresse",
    text: "Un dernier clic pour être prévenu de la sortie de Rugby TCG.",
    button: "Je confirme",
    pending: "Confirmation…",
    doneTitle: "C’est confirmé",
    done: "Nous vous écrirons à la sortie du jeu. En attendant, cherchez la carte de votre club.",
    invalid:
      "Ce lien n’est plus valable. Inscrivez-vous à nouveau sur le site pour en recevoir un autre.",
  },
  leave: {
    action: leaveWaitlistByLinkAction,
    title: "Me désinscrire",
    text: "Votre adresse sera effacée et vous ne recevrez plus nos e-mails.",
    button: "Me désinscrire",
    pending: "Désinscription…",
    doneTitle: "Vous êtes désinscrit",
    done: "Votre adresse est effacée. Vous pourrez vous réinscrire quand vous voulez.",
    invalid:
      "Ce lien est incomplet. Ouvrez-le de nouveau depuis l’e-mail, ou répondez-y : nous vous retirerons.",
  },
} as const;

/**
 * Page ouverte par un lien d'e-mail. Rien ne se passe sans un clic : les
 * antivirus de messagerie ouvrent les liens tout seuls.
 */
export function WaitlistLink({
  purpose,
  token,
}: {
  readonly purpose: keyof typeof PURPOSES;
  readonly token: string;
}) {
  const words = PURPOSES[purpose];
  const [state, action, isPending] = useActionState(words.action, "idle");
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-4xl font-extrabold">
        {state === "done" ? words.doneTitle : words.title}
      </h1>
      {state === "idle" ? (
        <form action={action} className="flex flex-col gap-4">
          <p className="text-chalk-muted">{words.text}</p>
          <input type="hidden" name="jeton" value={token} />
          <Button type="submit" disabled={isPending} aria-busy={isPending}>
            {isPending ? words.pending : words.button}
          </Button>
        </form>
      ) : (
        <>
          <p role="status" className="text-chalk-muted">
            {state === "done" ? words.done : words.invalid}
          </p>
          <a href={PUBLIC_SITE} className="text-pitch min-h-11 underline">
            Aller sur rugby-tcg.fr
          </a>
        </>
      )}
    </div>
  );
}
