import {
  closePrompt,
  isPromptClosed,
  leavePrompt,
  resumePrompt,
} from "./closed-prompt";

const MINUTE = 60_000;

afterEach(() => {
  vi.restoreAllMocks();
  window.sessionStorage.clear();
});

describe("popin fermée", () => {
  it("le reste tant que le joueur est là, même des heures", () => {
    expect(isPromptClosed("a")).toBe(false);
    closePrompt("a");
    expect(isPromptClosed("a", Date.now() + 600 * MINUTE)).toBe(true);
    expect(isPromptClosed("b")).toBe(false);
  });

  it("survit à une courte absence, pas à une longue", () => {
    closePrompt("a");
    leavePrompt("a", 0);
    resumePrompt("a", 5 * MINUTE);
    expect(isPromptClosed("a", 600 * MINUTE)).toBe(true);

    leavePrompt("a", 0);
    expect(isPromptClosed("a", 30 * MINUTE)).toBe(false);
    resumePrompt("a", 30 * MINUTE);
    expect(isPromptClosed("a", 0)).toBe(false);
  });

  it("ne note rien pour une popin jamais fermée", () => {
    leavePrompt("a", 0);
    resumePrompt("a", 0);
    expect(window.sessionStorage).toHaveLength(0);
  });

  it("marche aussi quand le navigateur refuse le stockage", () => {
    const refuse = () => {
      throw new Error("refusé");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(refuse);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(refuse);
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(refuse);
    closePrompt("refusée");
    expect(isPromptClosed("refusée")).toBe(true);
    leavePrompt("refusée", 0);
    resumePrompt("refusée", 60 * MINUTE);
    expect(isPromptClosed("refusée", 0)).toBe(false);
  });
});
