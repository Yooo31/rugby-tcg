import {
  base64UrlToBytes,
  currentSubscription,
  deniedHelp,
  pushSupport,
  subscribeDevice,
} from "./push";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15";

/** Simule un navigateur qui sait recevoir des notifications. */
function withPushApi(pushManager: Partial<PushManager> = {}) {
  vi.stubGlobal("PushManager", class {});
  vi.stubGlobal("Notification", { requestPermission: vi.fn() });
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { ready: Promise.resolve({ pushManager }) },
  });
}

function withUserAgent(userAgent: string) {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(userAgent);
}

function installed(standalone: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: standalone })),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "serviceWorker");
});

describe("notifications côté navigateur", () => {
  it("décode une clé base64 url sans remplissage", () => {
    expect([...base64UrlToBytes("AQID_-8")]).toEqual([1, 2, 3, 255, 239]);
  });

  it("signale un navigateur sans notifications", () => {
    // jsdom n'a ni service worker ni PushManager.
    expect(pushSupport()).toBe("unsupported");
  });

  it("reconnaît un navigateur qui sait recevoir des notifications", () => {
    withPushApi();
    expect(pushSupport()).toBe("supported");
  });

  it("demande d'installer le jeu sur iPhone avant de s'abonner", () => {
    withPushApi();
    withUserAgent(IPHONE);
    installed(false);
    expect(pushSupport()).toBe("install-first");
    installed(true);
    expect(pushSupport()).toBe("supported");
  });

  it("lit l'abonnement de l'appareil", async () => {
    const subscription = { endpoint: "https://push.test/1" };
    withPushApi({ getSubscription: vi.fn(async () => subscription as never) });
    expect(await currentSubscription()).toBe(subscription);
  });

  it("n'abonne pas l'appareil si le joueur refuse", async () => {
    const subscribe = vi.fn();
    withPushApi({ subscribe });
    vi.mocked(Notification.requestPermission).mockResolvedValue("denied");
    expect(await subscribeDevice("AQID")).toBeNull();
    expect(subscribe).not.toHaveBeenCalled();
  });

  it("abonne l'appareil avec la clé publique du serveur", async () => {
    const subscription = { endpoint: "https://push.test/1" };
    const subscribe = vi.fn(async () => subscription as never);
    withPushApi({ subscribe });
    vi.mocked(Notification.requestPermission).mockResolvedValue("granted");
    expect(await subscribeDevice("AQID")).toBe(subscription);
    expect(subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: new Uint8Array([1, 2, 3]),
    });
  });
});

describe("deniedHelp", () => {
  it("explique où réautoriser les notifications, selon l'appareil", () => {
    const android = "Mozilla/5.0 (Linux; Android 15; Pixel 7)";
    const help = (userAgent: string, isInstalled: boolean) =>
      deniedHelp({ userAgent, maxTouchPoints: 5 }, isInstalled);
    expect(help(IPHONE, true)).toMatch(/Réglages de l'appareil/);
    expect(help(android, true)).toMatch(/doigt sur l'icône/);
    expect(help(android, false)).toMatch(/réglages du navigateur/);
    expect(help("Mozilla/5.0 (Windows NT 10.0)", true)).toMatch(
      /réglages du navigateur/,
    );
  });
});
