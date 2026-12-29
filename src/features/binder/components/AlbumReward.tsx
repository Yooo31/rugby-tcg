import { Check } from "lucide-react";
import { AsyncButton } from "@/components/ui/async-button";
import { gainText } from "@/components/ui/reward";
import type { AlbumRewardView } from "@/domain";

/** Récompense de l'album, au pied de la couverture : annoncée, à prendre, prise. */
export function AlbumReward({
  view: { reward, status },
  onClaim,
}: {
  readonly view: AlbumRewardView;
  readonly onClaim: () => Promise<void>;
}) {
  if (status === "claimable")
    return (
      <AsyncButton
        onAction={onClaim}
        pendingLabel="Récupération…"
        doneSound="reward"
        doneMessage={`Récupéré : ${gainText(reward)}`}
        block
      >
        <span className="sr-only">Prendre la récompense : </span>
        <span aria-hidden>Prendre</span> {gainText(reward)}
      </AsyncButton>
    );
  return (
    <p className="text-chalk flex items-center justify-center gap-1.5 text-sm">
      {status === "claimed" ? (
        <>
          <Check aria-hidden className="size-4" />
          Récompense récupérée
        </>
      ) : (
        `Album complet : ${gainText(reward)}`
      )}
    </p>
  );
}
