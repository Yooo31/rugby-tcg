import { render } from "@testing-library/react";
import { playSound } from "@/lib/sounds";
import { RevealSound } from "./RevealSound";

const cancel = vi.fn();
vi.mock("@/lib/sounds", () => ({ playSound: vi.fn(() => cancel) }));

describe("RevealSound", () => {
  beforeEach(() => vi.clearAllMocks());

  it("fait claquer la carte, puis sonner sa rareté quand elle se montre", () => {
    const { rerender } = render(<RevealSound pull="legendary" delayMs={900} />);
    rerender(<RevealSound pull="legendary" delayMs={1200} />);
    expect(vi.mocked(playSound).mock.calls).toEqual([
      ["card", 750],
      ["legendary", 900],
    ]);
  });

  it("laisse une commune au bruit du carton", () => {
    render(<RevealSound pull="common" delayMs={100} />);
    expect(vi.mocked(playSound).mock.calls).toEqual([["card", 0]]);
  });

  it("n'attend pas une animation que le joueur a réduite", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    render(<RevealSound pull="epic" delayMs={900} />);
    expect(vi.mocked(playSound).mock.calls).toEqual([
      ["card", 0],
      ["epic", 0],
    ]);
    vi.unstubAllGlobals();
  });

  it("se tait si l'on passe la carte avant de la voir", () => {
    render(<RevealSound pull="rare" delayMs={500} />).unmount();
    expect(cancel).toHaveBeenCalledTimes(2);
  });
});
