import { act, renderHook } from "@testing-library/react";
import type { OwnedCard } from "@/domain";
import { makeClub } from "@/test/fixtures";
import { useFeaturedCard } from "./useFeaturedCard";

const card = (clubId: string, rarity: OwnedCard["rarity"]): OwnedCard => ({
  clubId,
  rarity,
  count: 1,
  firstObtainedAt: "2026-12-01T10:00:00.000Z",
});
const player = (username: string) => ({
  username,
  collection: [card("pau", "common"), card("brive", "epic")],
  clubsById: new Map(["pau", "brive"].map((id) => [id, makeClub({ id })])),
});

afterEach(() => window.localStorage.clear());

describe("useFeaturedCard", () => {
  it("garde la carte choisie d'une visite à l'autre, pour ce joueur seulement", () => {
    const first = renderHook(() => useFeaturedCard(player("Yoan")));
    expect(first.result.current.card?.clubId).toBe("brive");
    act(() => first.result.current.feature(card("pau", "common")));
    expect(first.result.current.card?.clubId).toBe("pau");
    first.unmount();

    const again = renderHook(() => useFeaturedCard(player("Yoan")));
    expect(again.result.current.card?.clubId).toBe("pau");
    const other = renderHook(() => useFeaturedCard(player("Autre")));
    expect(other.result.current.card?.clubId).toBe("brive");
  });
});
