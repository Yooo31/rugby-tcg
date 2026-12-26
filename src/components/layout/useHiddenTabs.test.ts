import { renderHook } from "@testing-library/react";
import { useHiddenHud, useHiddenTabs } from "./useHiddenTabs";

describe("useHiddenHud", () => {
  it("efface la barre du haut, et la rend quand l'écran est quitté", () => {
    const root = document.documentElement;
    const { unmount } = renderHook(() => useHiddenHud(true));
    expect(root).toHaveAttribute("data-hud", "hidden");
    unmount();
    expect(root).not.toHaveAttribute("data-hud");
  });
});

describe("useHiddenTabs", () => {
  it("efface les onglets à la demande, et les rend quand l'écran est quitté", () => {
    const root = document.documentElement;
    const { rerender, unmount } = renderHook(
      ({ isHidden }) => useHiddenTabs(isHidden),
      { initialProps: { isHidden: false } },
    );
    expect(root).not.toHaveAttribute("data-tabs");
    rerender({ isHidden: true });
    expect(root).toHaveAttribute("data-tabs", "hidden");
    unmount();
    expect(root).not.toHaveAttribute("data-tabs");
  });
});
