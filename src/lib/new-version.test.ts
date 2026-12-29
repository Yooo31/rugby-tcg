import { reloadIfOutdated } from "./new-version";

const reload = vi.fn();
const outdated = Object.assign(new Error("Server Action not found"), {
  name: "UnrecognizedActionError",
});

beforeEach(() => {
  reload.mockClear();
  window.sessionStorage.clear();
  vi.stubGlobal("location", { ...window.location, reload });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("nouvelle version", () => {
  it("recharge une fois, sans boucle, puis de nouveau à la version suivante", () => {
    expect(reloadIfOutdated(outdated, 100_000)).toBe(true);
    expect(reloadIfOutdated(outdated, 110_000)).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(reloadIfOutdated(outdated, 200_000)).toBe(true);
  });

  it("laisse passer toute autre erreur", () => {
    expect(reloadIfOutdated(new Error("panne"))).toBe(false);
    expect(reloadIfOutdated("panne")).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it("ne recharge pas si le navigateur ne peut pas s'en souvenir", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("refusé");
    });
    expect(reloadIfOutdated(outdated)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});
