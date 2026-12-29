import { siteEmailData } from "@/data/server";
import { createMailer } from "@/features/emails/server";
import { reportProblem } from "@/lib/sentry/report";
import {
  campaignPreview,
  deliverSiteEmails,
  sendCampaignTrial,
  sendConfirmation,
  sendRequestEmails,
} from "./deliver";

const { take, send, blockedSince } = vi.hoisted(() => ({
  take: vi.fn(async () => true),
  send: vi.fn(),
  blockedSince: vi.fn(async (): Promise<string[]> => []),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/sentry/report", () => ({ reportProblem: vi.fn() }));
vi.mock("@/features/emails/server", () => ({ createMailer: vi.fn() }));
vi.mock("@/data/server", () => ({
  createServerRateLimiter: () => ({ take }),
  siteEmailData: {
    budget: vi.fn(),
    claimConfirmation: vi.fn(),
    releaseConfirmation: vi.fn(),
    unsentConfirmations: vi.fn(),
    claimRequestAlerts: vi.fn(),
    releaseRequestAlerts: vi.fn(),
    canAcknowledge: vi.fn(),
    firstLaunch: vi.fn(),
    removeBlocked: vi.fn(),
    nextRecipients: vi.fn(),
    claimSend: vi.fn(),
    settleSend: vi.fn(),
  },
}));

const data = vi.mocked(siteEmailData);
const TOKEN = "11111111-1111-4111-8111-111111111111";
const REQUEST = {
  id: "r1",
  kind: "partner",
  organisation: "Marque",
  name: "Paul",
  role: null,
  topic: null,
  email: "paul@marque.fr",
  message: "Bonjour",
  handledAt: null,
  alertedAt: null,
  createdAt: new Date(),
};
const recipients = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    kind: "release" as const,
    email: `p${index}@test.fr`,
    token: TOKEN,
  }));
const sentTo = () => send.mock.calls.map(([email]) => email.to);

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("ADMIN_EMAILS", "yoan@test.fr");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://app.test");
  vi.mocked(createMailer).mockReturnValue({ send, blockedSince });
  take.mockResolvedValue(true);
  send.mockResolvedValue("sent");
  blockedSince.mockResolvedValue([]);
  data.budget.mockResolvedValue(200);
  data.claimConfirmation.mockResolvedValue(TOKEN);
  data.unsentConfirmations.mockResolvedValue([]);
  data.claimRequestAlerts.mockResolvedValue([]);
  data.canAcknowledge.mockResolvedValue(true);
  data.firstLaunch.mockResolvedValue(null);
  data.claimSend.mockResolvedValue(true);
});
afterEach(() => vi.unstubAllEnvs());

it("n'envoie rien sans clé, et ne réserve rien", async () => {
  vi.mocked(createMailer).mockReturnValue(null);
  await sendConfirmation("lea@test.fr");
  await sendRequestEmails("lea@test.fr");
  await deliverSiteEmails();
  expect(await sendCampaignTrial("date", "yoan@test.fr")).toBe(false);
  expect(data.claimConfirmation).not.toHaveBeenCalled();
  expect(data.claimRequestAlerts).not.toHaveBeenCalled();
});

describe("confirmation", () => {
  it("part avec le lien du jeton", async () => {
    await sendConfirmation("lea@test.fr");
    expect(send.mock.calls[0]?.[0].content.button.href).toContain(TOKEN);
    expect(data.releaseConfirmation).not.toHaveBeenCalled();
  });

  it("attend le lendemain si le quota est épuisé, ou si le lien est déjà parti", async () => {
    data.budget.mockResolvedValueOnce(0);
    await sendConfirmation("lea@test.fr");
    data.claimConfirmation.mockResolvedValueOnce(null);
    await sendConfirmation("lea@test.fr");
    expect(send).not.toHaveBeenCalled();
  });

  it("sera refaite après une panne, pas après un silence", async () => {
    send.mockResolvedValueOnce("unknown");
    await sendConfirmation("lea@test.fr");
    expect(data.releaseConfirmation).not.toHaveBeenCalled();
    send.mockResolvedValueOnce("failed");
    await sendConfirmation("lea@test.fr");
    expect(data.releaseConfirmation).toHaveBeenCalledWith("lea@test.fr");
  });
});

describe("demandes", () => {
  it("prévient l'administrateur, qui répond directement, et accuse réception", async () => {
    data.claimRequestAlerts.mockResolvedValueOnce([REQUEST]);
    await sendRequestEmails(REQUEST.email);
    expect(sentTo()).toEqual(["yoan@test.fr", "paul@marque.fr"]);
    expect(send.mock.calls[0]?.[0].replyTo).toBe("paul@marque.fr");
    expect(JSON.stringify(send.mock.calls[1])).not.toContain("Marque");
  });

  it("regroupe un afflux, et réessaie une alerte perdue", async () => {
    data.canAcknowledge.mockResolvedValue(false);
    take.mockResolvedValueOnce(false);
    await sendRequestEmails(REQUEST.email);
    expect(send).not.toHaveBeenCalled();

    data.claimRequestAlerts.mockResolvedValueOnce([
      REQUEST,
      { ...REQUEST, id: "r2" },
    ]);
    send.mockResolvedValueOnce("failed");
    await deliverSiteEmails();
    expect(send.mock.calls[0]?.[0]).not.toHaveProperty("replyTo");
    expect(data.releaseRequestAlerts).toHaveBeenCalledWith(["r1", "r2"]);
  });

  it("ne réserve aucune alerte sans administrateur", async () => {
    vi.stubEnv("ADMIN_EMAILS", "");
    await sendRequestEmails(REQUEST.email);
    expect(data.claimRequestAlerts).not.toHaveBeenCalled();
  });
});

describe("e-mails lancés", () => {
  beforeEach(() => data.firstLaunch.mockResolvedValue(new Date()));

  it("réserve chaque envoi avant de le faire, avec la désinscription", async () => {
    data.nextRecipients.mockResolvedValueOnce(recipients(2));
    data.claimSend.mockResolvedValueOnce(false);
    blockedSince.mockResolvedValueOnce(["mort@test.fr"]);
    await deliverSiteEmails();
    expect(data.removeBlocked).toHaveBeenCalledWith(["mort@test.fr"]);
    expect(sentTo()).toEqual(["p1@test.fr"]);
    expect(send.mock.calls[0]?.[0].headers).toEqual({
      "List-Unsubscribe": `<https://app.test/api/site/desinscription?jeton=${TOKEN}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    });
    expect(data.settleSend.mock.calls).toEqual([
      ["release", "p1@test.fr", "sent"],
    ]);
  });

  it("s'arrête à la première panne et libère cet envoi", async () => {
    data.nextRecipients.mockResolvedValueOnce(recipients(3));
    send.mockResolvedValueOnce("sent").mockResolvedValueOnce("failed");
    await deliverSiteEmails();
    expect(sentTo()).toHaveLength(2);
    expect(data.settleSend).toHaveBeenLastCalledWith(
      "release",
      "p1@test.fr",
      null,
    );
  });

  it("laisse réservé un envoi sans réponse : jamais deux fois", async () => {
    data.nextRecipients.mockResolvedValueOnce(recipients(2));
    send.mockResolvedValueOnce("unknown");
    await deliverSiteEmails();
    expect(sentTo()).toHaveLength(1);
    expect(data.settleSend).not.toHaveBeenCalled();
  });

  it("voit dans trois refus de suite une panne, pas trois mauvaises adresses", async () => {
    data.nextRecipients.mockResolvedValueOnce(recipients(5));
    send
      .mockResolvedValueOnce("refused")
      .mockResolvedValueOnce("sent")
      .mockResolvedValue("refused");
    await deliverSiteEmails();
    expect(sentTo()).toHaveLength(5);
    expect(data.settleSend).toHaveBeenCalledWith(
      "release",
      "p0@test.fr",
      "refused",
    );
    expect(
      data.settleSend.mock.calls.filter(([, , status]) => status === null),
    ).toHaveLength(3);
  });

  it("n'écrit à personne quand le quota est épuisé", async () => {
    data.budget.mockResolvedValue(0);
    await deliverSiteEmails();
    expect(data.nextRecipients).not.toHaveBeenCalled();
  });

  it("n'interrompt jamais la tâche des notifications", async () => {
    data.nextRecipients.mockRejectedValueOnce(new Error("base"));
    await expect(deliverSiteEmails()).resolves.toBeUndefined();
    expect(reportProblem).toHaveBeenCalledOnce();
  });
});

it("rattrape les confirmations en attente", async () => {
  data.unsentConfirmations.mockResolvedValueOnce([
    { email: "a@test.fr" },
    { email: "b@test.fr" },
  ]);
  await deliverSiteEmails();
  expect(sentTo()).toEqual(["a@test.fr", "b@test.fr"]);
});

it("envoie un essai identique à l'aperçu, qui ne désinscrit personne", async () => {
  expect(await sendCampaignTrial("date", "yoan@test.fr")).toBe(true);
  expect(send.mock.calls[0]?.[0].content).toEqual(campaignPreview("date"));
});
