import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as measure from "@/lib/measure";
import { MeasureBanner } from "./MeasureBanner";
import { MeasureSettings } from "./MeasureSettings";

let pathname = "/connexion";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
vi.mock("@/lib/measure", async (importOriginal) => ({
  ...(await importOriginal<typeof measure>()),
  isMeasured: vi.fn(() => true),
  startMeasure: vi.fn(),
  stopMeasure: vi.fn(),
  pauseMeasure: vi.fn(),
  renewChoice: vi.fn(),
  trackPage: vi.fn(),
}));

let cookies = "";
beforeEach(() => {
  vi.clearAllMocks();
  cookies = "";
  pathname = "/connexion";
  vi.mocked(measure.isMeasured).mockReturnValue(true);
  vi.spyOn(document, "cookie", "get").mockImplementation(() => cookies);
  vi.spyOn(document, "cookie", "set").mockImplementation((cookie) => {
    cookies = cookie.split(";")[0] ?? "";
  });
});

const banner = () =>
  screen.queryByRole("region", { name: "Mesure d'audience" });

describe("bandeau de mesure", () => {
  it("ne charge rien tant que le visiteur n'a pas répondu, ni s'il refuse", async () => {
    render(<MeasureBanner />);
    expect(banner()).toBeInTheDocument();
    expect(measure.startMeasure).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Refuser" }));
    expect(banner()).not.toBeInTheDocument();
    expect(measure.stopMeasure).toHaveBeenCalled();
    expect(measure.trackPage).not.toHaveBeenCalled();
  });

  it("compte chaque page une fois l'accord donné, sauf l'administration", async () => {
    const { rerender } = render(<MeasureBanner />);
    await userEvent.click(screen.getByRole("button", { name: "Accepter" }));
    expect(banner()).not.toBeInTheDocument();
    const pages = (count: number) =>
      vi.waitFor(() => expect(measure.trackPage).toHaveBeenCalledTimes(count));
    await pages(1);
    pathname = "/club";
    rerender(<MeasureBanner />);
    await pages(2);
    pathname = "/admin/site";
    rerender(<MeasureBanner />);
    expect(measure.pauseMeasure).toHaveBeenCalledOnce();
    expect(measure.trackPage).toHaveBeenCalledTimes(2);
  });

  it("ne se pose qu'à l'entrée du jeu, jamais sur un écran de jeu", () => {
    pathname = "/";
    render(<MeasureBanner />);
    expect(banner()).not.toBeInTheDocument();
  });

  it("suit un refus donné dans un autre onglet", () => {
    cookies = "mesure=granted.1000";
    render(<MeasureBanner />);
    expect(measure.startMeasure).toHaveBeenCalled();
    cookies = "mesure=denied.2000";
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(measure.stopMeasure).toHaveBeenCalled();
  });

  it("se tait hors du vrai domaine", () => {
    vi.mocked(measure.isMeasured).mockReturnValue(false);
    const { container } = render(
      <>
        <MeasureBanner />
        <MeasureSettings />
      </>,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("laisse changer d'avis à tout moment", async () => {
    cookies = "mesure=granted";
    render(<MeasureSettings />);
    expect(screen.getByRole("status")).toHaveTextContent("Vous avez accepté");
    await act(() =>
      userEvent.click(screen.getByRole("button", { name: "Refuser" })),
    );
    expect(screen.getByRole("status")).toHaveTextContent("Vous avez refusé");
    expect(measure.stopMeasure).toHaveBeenCalled();
  });
});
