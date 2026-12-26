import webpush, { WebPushError } from "web-push";
import { createWebPushSender } from "./web-push";

vi.mock("server-only", () => ({}));
vi.mock("web-push", async (importActual) => {
  const actual = await importActual<typeof import("web-push")>();
  const mocked = {
    setVapidDetails: vi.fn(),
    sendNotification: vi.fn(),
  };
  return { default: mocked, WebPushError: actual.WebPushError };
});

const TARGET = {
  endpoint: "https://push.test/abonnement",
  p256dh: "cle-publique",
  auth: "secret",
};
const MESSAGE = {
  title: "Un booster vous attend",
  body: "Ouvrez-le !",
  url: "/boosters",
};

function configure() {
  vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "publique");
  vi.stubEnv("VAPID_PRIVATE_KEY", "privee");
  vi.stubEnv("VAPID_SUBJECT", "mailto:contact@rugby.test");
}

/** L'expéditeur, configuré : il doit exister dès que les trois clés sont là. */
function sender() {
  configure();
  const send = createWebPushSender();
  if (!send) throw new Error("Les clés VAPID devraient suffire.");
  return send;
}

const gone = (status: number) =>
  new WebPushError("Abonnement expiré", status, {}, "", TARGET.endpoint);

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("expéditeur Web Push", () => {
  it.each([
    "NEXT_PUBLIC_VAPID_PUBLIC_KEY",
    "VAPID_PRIVATE_KEY",
    "VAPID_SUBJECT",
  ])("n'existe pas sans %s", (key) => {
    configure();
    vi.stubEnv(key, "");
    expect(createWebPushSender()).toBeNull();
    expect(webpush.setVapidDetails).not.toHaveBeenCalled();
  });

  it("signe avec les clés du serveur et envoie le message à l'appareil", async () => {
    vi.mocked(webpush.sendNotification).mockResolvedValue({} as never);
    expect(await sender()(TARGET, MESSAGE)).toBe("sent");
    expect(webpush.setVapidDetails).toHaveBeenCalledWith(
      "mailto:contact@rugby.test",
      "publique",
      "privee",
    );
    const [subscription, payload, options] = vi.mocked(webpush.sendNotification)
      .mock.calls[0];
    expect(subscription).toEqual({
      endpoint: TARGET.endpoint,
      keys: { p256dh: "cle-publique", auth: "secret" },
    });
    expect(JSON.parse(String(payload))).toEqual(MESSAGE);
    // Un appareil éteint reçoit encore la notification dans les heures qui suivent.
    expect(options?.TTL).toBeGreaterThan(0);
  });

  it.each([404, 410])(
    "reconnaît un appareil désabonné (HTTP %i), à oublier",
    async (status) => {
      vi.mocked(webpush.sendNotification).mockRejectedValue(gone(status));
      expect(await sender()(TARGET, MESSAGE)).toBe("gone");
    },
  );

  it("garde l'abonnement après une panne passagère du service", async () => {
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    vi.mocked(webpush.sendNotification).mockRejectedValueOnce(gone(500));
    expect(await sender()(TARGET, MESSAGE)).toBe("failed");
    vi.mocked(webpush.sendNotification).mockRejectedValueOnce(
      new Error("Réseau coupé"),
    );
    expect(await sender()(TARGET, MESSAGE)).toBe("failed");
    expect(error).toHaveBeenCalledTimes(2);
    error.mockRestore();
  });
});
