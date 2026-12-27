import { describe, expect, it, vi } from "vitest";
import { afterPageIdle, IDLE_TIMEOUT_MS } from "./page-idle";

/** Un navigateur dont on règle l'état du chargement et le calme. */
function fakeWindow({
  readyState,
  hasIdle,
}: {
  readonly readyState: DocumentReadyState;
  readonly hasIdle: boolean;
}) {
  let onLoad: (() => void) | null = null;
  let onIdle: (() => void) | null = null;
  const requestIdleCallback = vi.fn((callback: () => void) => {
    onIdle = callback;
    return 1;
  });
  const win = {
    document: { readyState },
    addEventListener: vi.fn((_type: string, listener: () => void) => {
      onLoad = listener;
    }),
    setTimeout: vi.fn((callback: () => void) => {
      callback();
      return 1;
    }),
    ...(hasIdle ? { requestIdleCallback } : {}),
  };
  return {
    win: win as unknown as Parameters<typeof afterPageIdle>[0],
    requestIdleCallback,
    load: () => onLoad?.(),
    idle: () => onIdle?.(),
  };
}

/** La promesse est-elle résolue, une fois les tâches en attente passées ? */
async function isDone(promise: Promise<void>) {
  let done = false;
  void promise.then(() => {
    done = true;
  });
  await Promise.resolve();
  await Promise.resolve();
  return done;
}

describe("afterPageIdle", () => {
  it("attend le chargement de la page, puis un moment calme", async () => {
    const fake = fakeWindow({ readyState: "interactive", hasIdle: true });
    const waiting = afterPageIdle(fake.win);
    expect(await isDone(waiting)).toBe(false);
    fake.load();
    expect(fake.requestIdleCallback).toHaveBeenCalledWith(
      expect.any(Function),
      { timeout: IDLE_TIMEOUT_MS },
    );
    expect(await isDone(waiting)).toBe(false);
    fake.idle();
    expect(await isDone(waiting)).toBe(true);
  });

  it("n'attend que le calme si la page est déjà chargée", async () => {
    const fake = fakeWindow({ readyState: "complete", hasIdle: true });
    const waiting = afterPageIdle(fake.win);
    expect(fake.win?.addEventListener).not.toHaveBeenCalled();
    fake.idle();
    expect(await isDone(waiting)).toBe(true);
  });

  it("passe juste après le chargement sans requestIdleCallback (Safari)", async () => {
    const fake = fakeWindow({ readyState: "loading", hasIdle: false });
    const waiting = afterPageIdle(fake.win);
    fake.load();
    expect(await isDone(waiting)).toBe(true);
  });

  it("attend le vrai navigateur par défaut", async () => {
    await expect(afterPageIdle()).resolves.toBeUndefined();
  });
});
