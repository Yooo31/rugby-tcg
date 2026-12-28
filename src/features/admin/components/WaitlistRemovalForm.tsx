"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { INITIAL_ADMIN_FORM_STATE } from "../lib/schemas";
import { leaveWaitlistAction } from "../server/actions";
import { FormMessage } from "./FormMessage";

/** Désinscrire une personne qui l'a demandé par e-mail. */
export function WaitlistRemovalForm() {
  const [state, action, isPending] = useActionState(
    leaveWaitlistAction,
    INITIAL_ADMIN_FORM_STATE,
  );
  return (
    <form action={action} className="flex flex-col gap-4">
      <TextField
        label="Retirer une adresse"
        name="email"
        type="email"
        required
        error={state.fieldErrors?.email}
      />
      <FormMessage state={state} />
      <Button type="submit" disabled={isPending} aria-busy={isPending}>
        Retirer
      </Button>
    </form>
  );
}
