"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useSyncExternalStore } from "react";
import {
  isMuted,
  playSound,
  prepareSounds,
  setMuted,
  subscribeMuted,
} from "@/lib/sounds";
import { cn } from "@/lib/utils";
import { Button } from "./button";

function useSoundSetting() {
  const muted = useSyncExternalStore(subscribeMuted, isMuted, () => false);
  const toggle = () => {
    setMuted(!muted);
    if (!muted) return;
    // On entend tout de suite que le son est revenu, et à quel volume.
    prepareSounds("card");
    playSound("card");
  };
  return { muted, toggle, Icon: muted ? VolumeX : Volume2 };
}

/** Réglage du son dans la page Compte. */
export function SoundToggle() {
  const { muted, toggle, Icon } = useSoundSetting();
  return (
    <Button variant="secondary" onClick={toggle}>
      <Icon aria-hidden className="size-5" />
      {muted ? "Remettre le son" : "Couper le son"}
    </Button>
  );
}

/** Le même réglage, à portée de doigt pendant l'ouverture d'un booster. */
export function SoundButton({ className }: { readonly className?: string }) {
  const { muted, toggle, Icon } = useSoundSetting();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={muted ? "Remettre le son" : "Couper le son"}
      className={cn(
        "text-chalk-muted hover:text-chalk grid size-11 place-items-center rounded-full transition-colors",
        className,
      )}
    >
      <Icon aria-hidden className="size-5" />
    </button>
  );
}
