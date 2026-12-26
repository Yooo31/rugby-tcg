import { stripeWebhook } from "./index";

vi.mock("server-only", () => ({}));
vi.mock("@/data/server", () => ({
  paymentData: { credit: vi.fn(), revoke: vi.fn() },
}));

afterEach(() => vi.unstubAllEnvs());

const request = () =>
  new Request("https://rugby.test/api/stripe/webhook", {
    method: "POST",
    body: "{}",
  });

describe("webhook Stripe exposé", () => {
  it("répond 503 tant que Stripe n'est pas configuré", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    const response = await stripeWebhook(request());
    expect(response.status).toBe(503);
  });

  it("vérifie la signature dès que Stripe est configuré", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fake");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_test");
    const response = await stripeWebhook(request());
    expect(response.status).toBe(400);
  });
});
