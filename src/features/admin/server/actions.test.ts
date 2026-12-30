import { adminData } from "@/data/server";
import { NegativeBalanceError } from "@/domain";
import { PromotionTooCloseError } from "@/data/server";
import {
  adjustPlayerAction,
  createPromotionAction,
  deleteSiteRequestAction,
  endPromotionAction,
  handleSiteRequestAction,
  launchCampaignAction,
  trialCampaignAction,
  leaveWaitlistAction,
} from "./actions";
import { sendCampaignTrial } from "@/features/site-forms/server";
import { requireAdmin } from "./guard";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@sentry/nextjs", () => ({}));
vi.mock("./guard", () => ({
  requireAdmin: vi.fn(async () => ({ email: "admin@rugby-tcg.test" })),
}));
vi.mock("@/features/site-forms/server", () => ({
  sendCampaignTrial: vi.fn(async () => true),
}));
vi.mock("@/data/server", () => ({
  adminData: {
    adjustPlayer: vi.fn(async () => undefined),
    createPromotion: vi.fn(async () => undefined),
    endPromotion: vi.fn(async () => undefined),
    setSiteRequestHandled: vi.fn(async () => undefined),
    deleteSiteRequest: vi.fn(async () => undefined),
    leaveWaitlist: vi.fn(async () => true),
    launchCampaign: vi.fn(async () => true),
  },
  PromotionTooCloseError: class PromotionTooCloseError extends Error {},
}));

const PLAYER_ID = "00000000-0000-4000-8000-000000000001";

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

const VALID = {
  playerId: PLAYER_ID,
  ingotsDelta: "50",
  boostersDelta: "0",
  reason: "Geste commercial",
};

describe("correction d'un joueur", () => {
  it("vérifie les droits avant tout", async () => {
    vi.mocked(requireAdmin).mockRejectedValueOnce(new Error("introuvable"));
    await expect(adjustPlayerAction({}, form(VALID))).rejects.toThrow();
    expect(adminData.adjustPlayer).not.toHaveBeenCalled();
  });

  it("refuse un joueur mal identifié", async () => {
    const state = await adjustPlayerAction(
      {},
      form({ ...VALID, playerId: "1" }),
    );
    expect(state.error).toBe("Joueur inconnu.");
  });

  it("renvoie les erreurs de saisie", async () => {
    const state = await adjustPlayerAction({}, form({ ...VALID, reason: "" }));
    expect(state.fieldErrors?.["reason"]).toBeDefined();
    expect(adminData.adjustPlayer).not.toHaveBeenCalled();
  });

  it("enregistre la correction au nom de l'administrateur", async () => {
    const state = await adjustPlayerAction({}, form(VALID));
    expect(adminData.adjustPlayer).toHaveBeenCalledWith(
      PLAYER_ID,
      expect.objectContaining({ ingotsDelta: 50 }),
      "admin@rugby-tcg.test",
    );
    expect(state.success).toBe("Correction enregistrée.");
  });

  it("refuse un solde négatif, et laisse remonter toute autre erreur", async () => {
    vi.mocked(adminData.adjustPlayer).mockRejectedValueOnce(
      new NegativeBalanceError(),
    );
    expect((await adjustPlayerAction({}, form(VALID))).error).toContain(
      "solde négatif",
    );
    vi.mocked(adminData.adjustPlayer).mockRejectedValueOnce(new Error("base"));
    await expect(adjustPlayerAction({}, form(VALID))).rejects.toThrow("base");
  });
});

describe("promotions", () => {
  const PROMO = {
    title: "Week-end du Top 14",
    percentOff: "30",
    startDay: "2027-03-06",
    endDay: "2027-03-07",
  };

  it("programme une promotion sur des jours entiers", async () => {
    const state = await createPromotionAction({}, form(PROMO));
    expect(adminData.createPromotion).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Week-end du Top 14", percentOff: 30 }),
      "admin@rugby-tcg.test",
    );
    expect(state.success).toBe("Promotion programmée.");
  });

  it("refuse une réduction hors bornes, ou trop proche d'une autre", async () => {
    const state = await createPromotionAction(
      {},
      form({ ...PROMO, percentOff: "80" }),
    );
    expect(state.fieldErrors?.["percentOff"]).toBeDefined();
    vi.mocked(adminData.createPromotion).mockRejectedValueOnce(
      new PromotionTooCloseError(),
    );
    expect((await createPromotionAction({}, form(PROMO))).error).toMatch(
      /30 jours/,
    );
  });

  it("arrête une promotion", async () => {
    await endPromotionAction(form({ promotionId: "pas-un-id" }));
    expect(adminData.endPromotion).not.toHaveBeenCalled();
    await endPromotionAction(form({ promotionId: PLAYER_ID }));
    expect(adminData.endPromotion).toHaveBeenCalledWith(PLAYER_ID);
  });
});

describe("demandes et pré-inscrits du site", () => {
  const requestId = PLAYER_ID;

  it("vérifie les droits avant tout", async () => {
    for (const run of [
      () => handleSiteRequestAction(form({ requestId, handled: "yes" })),
      () => deleteSiteRequestAction(form({ requestId })),
      () => leaveWaitlistAction({}, form({ email: "lea@test.fr" })),
    ]) {
      vi.mocked(requireAdmin).mockRejectedValueOnce(new Error("introuvable"));
      await expect(run()).rejects.toThrow("introuvable");
    }
    expect(adminData.setSiteRequestHandled).not.toHaveBeenCalled();
    expect(adminData.deleteSiteRequest).not.toHaveBeenCalled();
    expect(adminData.leaveWaitlist).not.toHaveBeenCalled();
  });

  it("traite, rouvre et supprime une demande bien identifiée", async () => {
    await handleSiteRequestAction(form({ requestId: "1", handled: "yes" }));
    await deleteSiteRequestAction(form({ requestId: "1" }));
    expect(adminData.setSiteRequestHandled).not.toHaveBeenCalled();
    expect(adminData.deleteSiteRequest).not.toHaveBeenCalled();

    await handleSiteRequestAction(form({ requestId, handled: "yes" }));
    await handleSiteRequestAction(form({ requestId, handled: "no" }));
    expect(vi.mocked(adminData.setSiteRequestHandled).mock.calls).toEqual([
      [requestId, true],
      [requestId, false],
    ]);
    await deleteSiteRequestAction(form({ requestId }));
    expect(adminData.deleteSiteRequest).toHaveBeenCalledWith(requestId);
  });

  it("retire une adresse, ou dit qu'elle n'est pas inscrite", async () => {
    expect((await leaveWaitlistAction({}, form({}))).fieldErrors).toBeDefined();
    const values = form({ email: "lea@test.fr" });
    expect((await leaveWaitlistAction({}, values)).success).toBeDefined();
    vi.mocked(adminData.leaveWaitlist).mockResolvedValueOnce(false);
    expect((await leaveWaitlistAction({}, values)).error).toBeDefined();
  });
});

describe("e-mails aux pré-inscrits", () => {
  const launch = (fields: Record<string, string>) =>
    launchCampaignAction({}, form(fields));
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("BREVO_API_KEY", "clé");
    vi.setSystemTime(new Date("2027-01-31T22:59:00Z"));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("vérifie les droits avant tout", async () => {
    for (const run of [
      () => launch({ campaign: "date", confirmed: "on" }),
      () => trialCampaignAction({}, form({ campaign: "date" })),
    ]) {
      vi.mocked(requireAdmin).mockRejectedValueOnce(new Error("introuvable"));
      await expect(run()).rejects.toThrow("introuvable");
    }
    expect(adminData.launchCampaign).not.toHaveBeenCalled();
    expect(sendCampaignTrial).not.toHaveBeenCalled();
  });

  it("n'annonce jamais la sortie avant le jour dit", async () => {
    const release = { campaign: "release", confirmed: "on" };
    expect((await launch(release)).error).toMatch(/pas encore sorti/);
    vi.setSystemTime(new Date("2027-01-31T23:00:00Z"));
    expect((await launch(release)).success).toBeDefined();
    expect((await launch({ campaign: "date", confirmed: "on" })).error).toMatch(
      /déjà sorti/,
    );
    expect(vi.mocked(adminData.launchCampaign).mock.calls).toEqual([
      ["release"],
    ]);
  });

  it("refuse sans confirmation, sans clé, deux fois ou un e-mail inconnu", async () => {
    expect((await launch({ campaign: "date" })).error).toMatch(/Cochez/);
    expect((await launch({ campaign: "pub" })).error).toBeDefined();
    vi.mocked(adminData.launchCampaign).mockResolvedValueOnce(false);
    expect((await launch({ campaign: "date", confirmed: "on" })).error).toMatch(
      /déjà lancé/,
    );
    vi.stubEnv("BREVO_API_KEY", "");
    expect((await launch({ campaign: "date", confirmed: "on" })).error).toMatch(
      /BREVO_API_KEY/,
    );
  });

  it("envoie l'essai à l'administrateur connecté, et dit s'il échoue", async () => {
    const trial = () => trialCampaignAction({}, form({ campaign: "date" }));
    expect((await trial()).success).toBeDefined();
    vi.mocked(sendCampaignTrial).mockResolvedValueOnce(false);
    expect((await trial()).error).toBeDefined();
    expect((await trialCampaignAction({}, form({}))).error).toBeDefined();
  });
});
