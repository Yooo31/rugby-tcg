import { LOCAL_BOOSTER_PRICES, type LocalArea } from "@/domain";
import type { OpenedBooster, ReadyGame } from "@/features/game";
import type { PackVariant } from "./pack-variant";

/** Le booster à ouvrir. Un booster local se paie en lingots, à l'ouverture. */
export type BoosterRequest =
  | { readonly kind: "general" }
  | { readonly kind: "vip" }
  | { readonly kind: "local"; readonly area: LocalArea };

/** Le sachet régional sert aussi au booster départemental. */
export function requestVariant({ kind }: BoosterRequest): PackVariant {
  return kind === "local" ? "regional" : kind;
}

/** Boosters de la réserve, gratuits et bonus. */
export function boostersLeft({ boosters }: Pick<ReadyGame, "boosters">) {
  return boosters.free + boosters.bonus;
}

/** Le joueur peut-il ouvrir ce booster maintenant ? Le serveur a le dernier mot. */
export function canOpen(
  game: Pick<ReadyGame, "boosters" | "vip" | "ingots">,
  request: BoosterRequest,
): boolean {
  switch (request.kind) {
    case "general":
      return boostersLeft(game) > 0;
    case "vip":
      return game.vip.booster.status === "ready";
    case "local":
      return game.ingots >= LOCAL_BOOSTER_PRICES[request.area.kind];
  }
}

/** Demande le tirage au serveur. */
export function drawRequest(
  game: ReadyGame,
  request: BoosterRequest,
): Promise<OpenedBooster> {
  switch (request.kind) {
    case "general":
      return game.openBooster();
    case "vip":
      return game.openVipBooster();
    case "local":
      return game.openLocalBooster(request.area);
  }
}
