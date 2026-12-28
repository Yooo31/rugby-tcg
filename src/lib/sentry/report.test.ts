import * as Sentry from "@sentry/nextjs";
import { reportProblem } from "./report";

vi.mock("@sentry/nextjs", () => ({ captureMessage: vi.fn() }));

describe("signalement d'un problème", () => {
  it("l'écrit au journal et l'envoie à Sentry, message fixe et détails à part", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    reportProblem("Paiement à rembourser à la main", { reference: "cs_1" });
    expect(log).toHaveBeenCalledWith("Paiement à rembourser à la main", {
      reference: "cs_1",
    });
    expect(Sentry.captureMessage).toHaveBeenCalledWith(
      "Paiement à rembourser à la main",
      { level: "error", extra: { reference: "cs_1" } },
    );
  });

  it("accepte un problème sans détail", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    reportProblem("Problème");
    expect(Sentry.captureMessage).toHaveBeenLastCalledWith("Problème", {
      level: "error",
      extra: {},
    });
  });
});
