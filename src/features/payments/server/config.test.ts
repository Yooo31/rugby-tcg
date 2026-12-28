import Stripe from "stripe";
import { paymentData } from "@/data/server";
import { isLiveMode, stripeClient, webhookDependencies } from "./config";

vi.mock("server-only", () => ({}));
vi.mock("@/data/server", () => ({
  paymentData: { credit: vi.fn(), revoke: vi.fn() },
}));

const TEST_KEY = "sk_test_fake";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("configuration de Stripe", () => {
  it("n'a pas de client sans clé secrète (local, CI)", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    expect(stripeClient()).toBeNull();
    expect(webhookDependencies()).toBeNull();
  });

  it("crée un client avec la clé secrète", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", TEST_KEY);
    expect(stripeClient()).toBeInstanceOf(Stripe);
  });

  it("n'attend des paiements réels qu'avec une clé de production", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", TEST_KEY);
    expect(isLiveMode()).toBe(false);
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fake");
    expect(isLiveMode()).toBe(true);
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    expect(isLiveMode()).toBe(false);
  });

  it("refuse le webhook sans son secret de signature", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", TEST_KEY);
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");
    expect(webhookDependencies()).toBeNull();
  });
});

describe("dépendances du webhook", () => {
  beforeEach(() => {
    vi.stubEnv("STRIPE_SECRET_KEY", TEST_KEY);
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_test");
  });

  function dependencies() {
    const deps = webhookDependencies();
    if (!deps) throw new Error("Stripe devrait être configuré.");
    return deps;
  }

  it("crédite et retire par les données de paiement du serveur", () => {
    const deps = dependencies();
    expect(deps.secret).toBe("whsec_test");
    expect(deps.credit).toBe(paymentData.credit);
    expect(deps.revoke).toBe(paymentData.revoke);
  });

  it("rembourse une seule fois un même paiement (clé d'idempotence)", async () => {
    const deps = dependencies();
    const create = vi
      .spyOn(deps.stripe.refunds, "create")
      .mockResolvedValue(
        {} as Awaited<ReturnType<Stripe["refunds"]["create"]>>,
      );
    await deps.refund("pi_1", "cs_test_1");
    expect(create).toHaveBeenCalledWith(
      { payment_intent: "pi_1", reason: "duplicate" },
      { idempotencyKey: "refund-cs_test_1" },
    );
  });

  it("retrouve la session de paiement d'un paiement, ou rien", async () => {
    const deps = dependencies();
    const list = vi.spyOn(deps.stripe.checkout.sessions, "list");
    list.mockResolvedValueOnce({
      data: [{ id: "cs_test_1" }],
    } as unknown as Awaited<
      ReturnType<typeof deps.stripe.checkout.sessions.list>
    >);
    expect(await deps.sessionOfPayment("pi_1")).toBe("cs_test_1");
    expect(list).toHaveBeenCalledWith({ payment_intent: "pi_1", limit: 1 });

    list.mockResolvedValueOnce({
      data: [],
    } as unknown as Awaited<
      ReturnType<typeof deps.stripe.checkout.sessions.list>
    >);
    expect(await deps.sessionOfPayment("pi_inconnu")).toBeNull();
  });
});
