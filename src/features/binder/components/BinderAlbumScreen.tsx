"use client";

import { AlbumDetailScreen } from "@/features/albums";
import { BinderFrame } from "./BinderFrame";

/** Un album du classeur, provisoire : l'ancien écran d'album (#154 le remplace). */
export function BinderAlbumScreen({ albumId }: { readonly albumId: string }) {
  return (
    <BinderFrame back={{ href: "/classeur", label: "Retour au classeur" }}>
      <AlbumDetailScreen albumId={albumId} />
    </BinderFrame>
  );
}
