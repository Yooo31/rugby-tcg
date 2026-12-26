"use client";

import { useState } from "react";
import { Chip } from "@/components/ui/chip";
import { AlbumsScreen } from "@/features/albums";
import { CollectionScreen } from "@/features/collection";
import { BinderFrame } from "./BinderFrame";

const VIEWS = [
  { id: "cards", label: "Cartes" },
  { id: "albums", label: "Albums" },
] as const;

type View = (typeof VIEWS)[number]["id"];

/** Classeur provisoire : la collection et les albums d'avant, réunis (#154 le remplace). */
export function BinderScreen() {
  const [view, setView] = useState<View>("cards");
  return (
    <BinderFrame
      back={{ href: "/club", label: "Retour à Mon club" }}
      actions={VIEWS.map(({ id, label }) => (
        <Chip key={id} selected={view === id} onClick={() => setView(id)}>
          {label}
        </Chip>
      ))}
    >
      {view === "cards" ? <CollectionScreen /> : <AlbumsScreen />}
    </BinderFrame>
  );
}
