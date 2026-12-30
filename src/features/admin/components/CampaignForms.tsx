"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import type { Campaign } from "@/features/site-forms";
import { INITIAL_ADMIN_FORM_STATE } from "../lib/schemas";
import { launchCampaignAction, trialCampaignAction } from "../server/actions";
import { FormMessage } from "./FormMessage";

/** Relire l'e-mail dans sa boîte, puis l'envoyer à tous, une case cochée en plus. */
export function CampaignForms({
  campaign,
  recipients,
  canLaunch,
}: {
  readonly campaign: Campaign;
  readonly recipients: number;
  readonly canLaunch: boolean;
}) {
  const [trial, trialAction, isTrying] = useActionState(
    trialCampaignAction,
    INITIAL_ADMIN_FORM_STATE,
  );
  const [launch, launchAction, isLaunching] = useActionState(
    launchCampaignAction,
    INITIAL_ADMIN_FORM_STATE,
  );
  return (
    <div className="flex flex-col gap-4">
      <form action={trialAction} className="flex flex-col gap-2">
        <input type="hidden" name="campaign" value={campaign} />
        <Button
          type="submit"
          variant="secondary"
          disabled={isTrying}
          aria-busy={isTrying}
        >
          {isTrying ? "Envoi…" : "M’envoyer un essai"}
        </Button>
        <FormMessage state={trial} />
      </form>
      {canLaunch ? (
        <form action={launchAction} className="flex flex-col gap-2">
          <input type="hidden" name="campaign" value={campaign} />
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input
              type="checkbox"
              name="confirmed"
              required
              className="size-5"
            />
            Envoyer à {recipients} adresses confirmées
          </label>
          <Button
            type="submit"
            disabled={isLaunching || recipients === 0}
            aria-busy={isLaunching}
          >
            {isLaunching ? "Lancement…" : "Lancer l’envoi"}
          </Button>
        </form>
      ) : null}
      {/* Hors du formulaire, qui disparaît une fois l'envoi lancé. */}
      <FormMessage state={launch} />
    </div>
  );
}
