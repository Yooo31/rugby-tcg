"use client";

import { Share2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { PendingLabel } from "@/components/ui/pending-label";
import { useToast } from "@/components/ui/toast";
import type { Club, Rarity } from "@/domain";

/** Partage la carte en image story (Instagram, WhatsApp…) ; sinon la télécharge. */
export function ShareCardButton({
  club,
  rarity,
}: {
  readonly club: Club;
  readonly rarity: Rarity;
}) {
  const [isPending, setIsPending] = useState(false);
  const toast = useToast();
  const url = `/partage/carte?club=${encodeURIComponent(club.id)}&rarete=${rarity}`;

  const share = async () => {
    setIsPending(true);
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Image indisponible.");
      const blob = await response.blob();
      const file = new File([blob], `${club.id}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: club.name });
        return;
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = file.name;
      link.click();
      URL.revokeObjectURL(link.href);
    } catch (error) {
      // Partage annulé par le joueur : rien à signaler.
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.fail(error);
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Button
      variant="secondary"
      onClick={share}
      disabled={isPending}
      aria-busy={isPending}
      block
    >
      {isPending ? (
        <PendingLabel>Création de l&apos;image…</PendingLabel>
      ) : (
        <>
          <Share2 aria-hidden className="size-5" />
          Partager en story
        </>
      )}
    </Button>
  );
}
