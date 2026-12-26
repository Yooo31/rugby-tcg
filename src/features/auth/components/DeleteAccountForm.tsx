"use client";

import { TextField } from "@/components/ui/text-field";
import { useGame } from "@/features/game";
import { forgetPlayer } from "@/lib/device-storage";
import { DELETE_CONFIRMATION } from "../lib/schemas";
import { deleteAccount } from "../server/actions";
import { AuthForm } from "./AuthForm";

/** Suppression définitive du compte, repliée par défaut pour éviter un geste malheureux. */
export function DeleteAccountForm() {
  const game = useGame();
  const deleteAndForget: typeof deleteAccount = async (state, formData) => {
    const next = await deleteAccount(state, formData);
    // Compte supprimé : ses réglages quittent aussi l'appareil.
    if (next.redirectTo && game.status === "ready" && game.username)
      forgetPlayer(game.username);
    return next;
  };
  return (
    <details className="group">
      <summary className="text-danger-ink flex min-h-11 cursor-pointer items-center text-sm font-medium">
        Supprimer mon compte
      </summary>
      <div className="mt-2 flex flex-col gap-4">
        <p className="text-ink-muted text-sm text-pretty">
          Votre compte, votre collection, vos lingots et tout votre historique
          seront effacés définitivement. Rien ne pourra être récupéré.
        </p>
        <AuthForm
          action={deleteAndForget}
          submitLabel="Supprimer définitivement"
        >
          {(state) => (
            <>
              <TextField
                label="Mot de passe"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                error={state.fieldErrors?.password}
              />
              <TextField
                label={`Recopiez ${DELETE_CONFIRMATION}`}
                name="confirmation"
                autoComplete="off"
                required
                error={state.fieldErrors?.confirmation}
              />
            </>
          )}
        </AuthForm>
      </div>
    </details>
  );
}
