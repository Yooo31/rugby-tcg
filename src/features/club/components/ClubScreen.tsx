"use client";

import {
  ChevronRight,
  Crown,
  Settings2,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { GameGate, type ReadyGame } from "@/features/game";
import { InstallAppCard } from "@/features/install";
import { SeasonTeaser } from "@/features/season";

const LINKS: readonly {
  readonly href: string;
  readonly label: string;
  readonly icon: LucideIcon;
}[] = [
  { href: "/classement", label: "Classement", icon: Users },
  { href: "/saison", label: "Passe de saison", icon: Trophy },
  { href: "/vip", label: "Pass VIP", icon: Crown },
  { href: "/compte", label: "Mon compte", icon: Settings2 },
];

/** Mon club, écran provisoire : des liens, avant le casier du joueur (#154). */
export function ClubScreen() {
  return <GameGate>{(game) => <ClubHouse game={game} />}</GameGate>;
}

function ClubHouse({ game }: { readonly game: ReadyGame }) {
  return (
    <div className="mx-auto h-full max-w-lg scrollbar-none overflow-y-auto pb-4">
      <h1 className="mb-3 truncate text-3xl font-extrabold normal-case">
        {game.username}
      </h1>
      <div className="grid gap-3">
        <ButtonLink href="/classeur" size="lg" block>
          Mon classeur
        </ButtonLink>
        <SeasonTeaser progress={game.season} />
        <ul className="bg-paper text-ink rounded-sheet px-4 py-1">
          {LINKS.map(({ href, label, icon: Icon }) => (
            <li
              key={href}
              className="border-paper-line border-b-2 border-dashed last:border-0"
            >
              <Link
                href={href}
                className="font-display flex min-h-13 items-center gap-3 text-xl font-bold"
              >
                <Icon aria-hidden className="size-6" />
                <span className="flex-1">{label}</span>
                <ChevronRight aria-hidden className="size-5" />
              </Link>
            </li>
          ))}
        </ul>
        <InstallAppCard dismissible />
      </div>
    </div>
  );
}
