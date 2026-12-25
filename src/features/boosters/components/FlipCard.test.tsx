import { render, waitFor } from "@testing-library/react";
import { FlipCard } from "./FlipCard";

describe("FlipCard", () => {
  it("ne laisse jamais voir le dos et la face ensemble, ni la face trop tôt", async () => {
    const card = (isTurned: boolean) => (
      <FlipCard
        face="Face"
        isTurned={isTurned}
        delay={0}
        duration={0.2}
        bump={1.1}
      />
    );
    const { container, rerender } = render(card(false));
    const opacity = (side: string) =>
      container.querySelector<HTMLElement>(`[data-side="${side}"]`)?.style
        .opacity;
    expect([opacity("face"), opacity("back")]).toEqual(["0", "1"]);

    const seen: string[] = [];
    const observer = new MutationObserver(() => {
      const state = `${opacity("face")}${opacity("back")}`;
      if (seen.at(-1) !== state) seen.push(state);
    });
    observer.observe(container, {
      attributes: true,
      attributeFilter: ["style"],
      subtree: true,
    });
    rerender(card(true));
    await waitFor(() => expect(opacity("face")).toBe("1"));
    await waitFor(() => expect(opacity("back")).toBe("0"));
    observer.disconnect();
    // Un seul échange : pas d'aller-retour, donc pas d'éclair.
    expect(seen.filter((state) => state !== "01")).toEqual(["10"]);
  });
});
