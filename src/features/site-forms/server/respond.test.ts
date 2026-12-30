import { siteData } from "@/data/server";
import { sendConfirmation, sendRequestEmails } from "./deliver";
import { siteFormResponse } from "./respond";

const { take } = vi.hoisted(() => ({ take: vi.fn(async () => true) }));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: (run: () => unknown) => run() }));
vi.mock("./deliver", () => ({
  sendConfirmation: vi.fn(),
  sendRequestEmails: vi.fn(),
}));
vi.mock("@/data/server", () => ({
  createServerRateLimiter: () => ({ take }),
  siteData: { joinWaitlist: vi.fn(), saveRequest: vi.fn() },
}));

const SITE = "https://rugby-tcg.fr";

function send(
  form: string,
  values: Record<string, string>,
  headers: Record<string, string> = { origin: SITE },
) {
  return siteFormResponse(
    new Request(`https://jeu.test/api/site/${form}`, {
      method: "POST",
      headers,
      body: new URLSearchParams(values),
    }),
    form,
  );
}

const SIGN_UP = { email: "Lea@Test.fr", consent: "on" };

describe("formulaires du site", () => {
  beforeEach(() => vi.clearAllMocks());

  it("enregistre une pré-inscription et répond au site", async () => {
    const response = await send("pre-inscription", SIGN_UP);
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe(SITE);
    expect(siteData.joinWaitlist).toHaveBeenCalledWith(
      "lea@test.fr",
      expect.any(String),
      null,
    );
    expect(sendConfirmation).toHaveBeenCalledWith("lea@test.fr");
    await send("pre-inscription", { ...SIGN_UP, source: "TikTok" });
    expect(siteData.joinWaitlist).toHaveBeenLastCalledWith(
      "lea@test.fr",
      expect.any(String),
      "tiktok",
    );
  });

  it("enregistre une demande, sans les champs inconnus", async () => {
    const partner = {
      kind: "partner",
      organisation: "Marque",
      name: "Paul",
      email: "paul@marque.fr",
      message: "Bonjour",
    };
    await send("demande", { ...partner, handledAt: "2026-01-01" });
    expect(siteData.saveRequest).toHaveBeenCalledWith(partner);
    expect(sendRequestEmails).toHaveBeenCalledWith("paul@marque.fr");
  });

  it("nettoie la saisie avant de la vérifier", async () => {
    const response = await send("demande", {
      kind: "partner",
      organisation: "Mar\u0000que",
      name: "\u200b",
      email: "paul@marque.fr",
      message: "Bonjour",
    });
    expect((await response.json()).fields).toEqual({
      name: expect.any(String),
    });
    expect(siteData.saveRequest).not.toHaveBeenCalled();
  });

  it("dit quel champ corriger", async () => {
    const response = await send("pre-inscription", { email: "lea@" });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      fields: { email: expect.any(String), consent: expect.any(String) },
    });
    expect(siteData.joinWaitlist).not.toHaveBeenCalled();
  });

  it("refuse une autre origine, ou aucune, avant tout le reste", async () => {
    for (const headers of [
      { origin: "https://pirate.com" },
      { via: "curl" },
    ] as Record<string, string>[]) {
      const response = await send("pre-inscription", SIGN_UP, headers);
      expect(response.status).toBe(403);
    }
    expect(take).not.toHaveBeenCalled();
  });

  it("limite les envois par visiteur, sans garder son adresse IP", async () => {
    take.mockResolvedValueOnce(false);
    const response = await send("pre-inscription", SIGN_UP, {
      origin: SITE,
      "x-real-ip": "203.0.113.7",
    });
    expect(response.status).toBe(429);
    expect(take).toHaveBeenCalledWith(expect.not.stringContaining("203.0.113"));
    expect(siteData.joinWaitlist).not.toHaveBeenCalled();
  });

  it("fait croire au robot que tout va bien, sans rien enregistrer", async () => {
    const response = await send("pre-inscription", {
      ...SIGN_UP,
      website: "https://spam.test",
    });
    expect(response.status).toBe(200);
    expect(siteData.joinWaitlist).not.toHaveBeenCalled();
    expect(sendConfirmation).not.toHaveBeenCalled();
  });

  it("refuse un formulaire inconnu ou un envoi démesuré", async () => {
    expect((await send("constructor", SIGN_UP)).status).toBe(404);
    expect(
      (await send("demande", { message: "a".repeat(20_001) })).status,
    ).toBe(413);
  });
});
