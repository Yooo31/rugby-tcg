"use client";

import { LogOut } from "lucide-react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { PendingLabel } from "@/components/ui/pending-label";
import { SIGN_IN_PATH } from "@/lib/supabase/routes";
import { signOut } from "../server/actions";

/**
 * Déconnexion suivie d'un rechargement complet : Next.js garde sinon les
 * écrans quittés en mémoire, et le compte suivant verrait ceux du précédent.
 */
export function SignOutButton() {
  return (
    <form
      action={async () => {
        await signOut();
        window.location.replace(SIGN_IN_PATH);
      }}
    >
      <SubmitButton />
    </form>
  );
}

/** À part : `useFormStatus` lit le formulaire qui l'entoure. */
function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variant="secondary"
      block
      disabled={pending}
      aria-busy={pending}
    >
      {pending ? (
        <PendingLabel>Déconnexion…</PendingLabel>
      ) : (
        <>
          <LogOut aria-hidden className="size-5" />
          Se déconnecter
        </>
      )}
    </Button>
  );
}
