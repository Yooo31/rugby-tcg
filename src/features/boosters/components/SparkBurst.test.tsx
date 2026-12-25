import { render, waitFor } from "@testing-library/react";
import { SparkBurst } from "./SparkBurst";

describe("SparkBurst", () => {
  const arc = vi.fn();
  const cardRef = { current: document.createElement("div") };

  beforeEach(() => {
    arc.mockClear();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      scale: vi.fn(),
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      fill: vi.fn(),
      arc,
    } as unknown as RenderingContext);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const setMotion = (isReduced: boolean) =>
    vi.stubGlobal("matchMedia", () => ({ matches: isReduced }));

  it("lance des éclats pour une carte rare", async () => {
    setMotion(false);
    const { unmount } = render(
      <SparkBurst pull="rare" delayMs={0} cardRef={cardRef} />,
    );
    await waitFor(() => expect(arc).toHaveBeenCalled());
    unmount();
  });

  it.each([
    ["une commune", "common", false],
    ["un joueur qui réduit les animations", "legendary", true],
  ] as const)("reste éteinte pour %s", async (_, pull, isReduced) => {
    setMotion(isReduced);
    render(<SparkBurst pull={pull} delayMs={0} cardRef={cardRef} />);
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(arc).not.toHaveBeenCalled();
  });
});
