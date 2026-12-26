import { act, renderHook } from "@testing-library/react";
import type { OwnedCard, SpecialCollection } from "@/domain";
import { useNewCards } from "./useNewCards";

const at = (day: number) => new Date(Date.UTC(2026, 11, day, 10)).toISOString();
const card = (clubId: string, day: number): OwnedCard => ({
  clubId,
  rarity: "common",
  count: 1,
  firstObtainedAt: at(day),
});

function renderNewCards(username: string | null, collection: OwnedCard[]) {
  return renderHook(
    (props: {
      collection: OwnedCard[];
      specialCards: SpecialCollection;
      username: string | null;
    }) => useNewCards(props),
    {
      initialProps: {
        username,
        collection,
        specialCards: [] as SpecialCollection,
      },
    },
  );
}

afterEach(() => window.localStorage.clear());

describe("useNewCards", () => {
  it("signale les premières cartes d'un nouveau joueur, jusqu'à sa visite du classeur", () => {
    const { result, rerender } = renderNewCards("Yoan", []);
    expect(result.current.count).toBe(0);

    const collection = [card("pau", 1), card("brive", 1)];
    const specialCards = [
      { id: "equipe-de-france", count: 1, firstObtainedAt: at(1) },
    ] as const;
    rerender({ username: "Yoan", collection, specialCards });
    expect(result.current.count).toBe(3);
    expect(result.current.isNew(collection[0]!)).toBe(true);

    act(() => result.current.markSeen());
    expect(result.current.count).toBe(0);
    expect(result.current.isNew(collection[0]!)).toBe(false);

    rerender({
      username: "Yoan",
      collection: [...collection, card("agen", 2)],
      specialCards,
    });
    expect(result.current.count).toBe(1);
  });

  it("ne marque rien à la première visite d'un compte qui a déjà des cartes", () => {
    const { result, rerender } = renderNewCards("Ancien", [card("pau", 1)]);
    expect(result.current.count).toBe(0);
    rerender({
      username: "Ancien",
      collection: [card("pau", 1), card("agen", 2)],
      specialCards: [],
    });
    expect(result.current.count).toBe(1);
  });

  it("attend le pseudo pour suivre un joueur", () => {
    const { result } = renderNewCards(null, [card("pau", 1)]);
    act(() => result.current.markSeen());
    expect(result.current.count).toBe(0);
    expect(window.localStorage).toHaveLength(0);
  });
});
