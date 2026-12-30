import * as Sentry from "@sentry/nextjs";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CrashScreen } from "./CrashScreen";

vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));

const onLine = vi.spyOn(navigator, "onLine", "get");
const reload = vi.fn();
const error = new Error("Failed to fetch");

beforeEach(() => {
  vi.mocked(Sentry.captureException).mockClear();
  reload.mockClear();
  vi.stubGlobal("location", { ...window.location, reload });
});
afterEach(() => vi.unstubAllGlobals());

describe("CrashScreen", () => {
  it("en ligne : carton rouge, signalé, et Réessayer relance l'écran", async () => {
    onLine.mockReturnValue(true);
    const reset = vi.fn();
    render(<CrashScreen error={error} reset={reset} />);
    expect(
      screen.getByRole("heading", { name: "Carton rouge" }),
    ).toBeInTheDocument();
    expect(Sentry.captureException).toHaveBeenCalledWith(error);
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(reset).toHaveBeenCalled();
  });

  it("hors ligne : hors-jeu, rien de signalé, rechargé au retour du réseau", () => {
    onLine.mockReturnValue(false);
    render(<CrashScreen error={error} reset={vi.fn()} />);
    expect(
      screen.getByRole("heading", { name: "Hors-jeu" }),
    ).toBeInTheDocument();
    expect(Sentry.captureException).not.toHaveBeenCalled();

    onLine.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(reload).toHaveBeenCalled();
  });

  it("page d'avant une mise en production : rechargée, rien de signalé", () => {
    onLine.mockReturnValue(true);
    window.sessionStorage.clear();
    const outdated = Object.assign(new Error("inconnue"), {
      name: "UnrecognizedActionError",
    });
    render(<CrashScreen error={outdated} reset={vi.fn()} />);
    expect(reload).toHaveBeenCalledOnce();
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  it("hors ligne, Réessayer recharge la page", async () => {
    onLine.mockReturnValue(false);
    render(<CrashScreen error={error} reset={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(reload).toHaveBeenCalled();
  });
});
