import { renderHook } from "@testing-library/react";
import { useHiddenTabs } from "./useHiddenTabs";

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
