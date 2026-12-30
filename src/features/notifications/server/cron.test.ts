import { notificationsCronResponse } from "./cron";
import { siteData } from "@/data/server";
import { deliverSiteEmails } from "@/features/site-forms/server";
import { monitorCron } from "@/lib/sentry/monitor";

vi.mock("server-only", () => ({}));
vi.mock("@/features/site-forms/server", () => ({
  deliverSiteEmails: vi.fn(async () => undefined),
}));
vi.mock("@/lib/sentry/monitor", () => ({
  NOTIFICATIONS_MONITOR: { slug: "notifications", config: {} },
  monitorCron: vi.fn((_monitor: unknown, run: () => Promise<Response>) =>
    run(),
  ),
}));
vi.mock("@/data/server", () => ({
  accountData: { deleteInactive: vi.fn(async () => 0) },
  siteData: { purge: vi.fn(async () => 0) },
  notificationData: {
    sendDue: vi.fn(async () => ({ players: 2, sent: 1, removed: 0 })),
  },
}));

const SECRET = "secret-de-test";
const call = (authorization?: string) =>
  notificationsCronResponse(
    new Request("https://rugby-tcg.test/api/cron/notifications", {
      headers: authorization ? { authorization } : {},
    }),
  );

describe("tâche planifiée des notifications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("CRON_SECRET", SECRET);
  });
  afterEach(() => vi.unstubAllEnvs());

  it("refuse un appel sans le bon secret, sans compter de passage", async () => {
    expect((await call("Bearer faux")).status).toBe(401);
    expect((await call()).status).toBe(401);
    expect(monitorCron).not.toHaveBeenCalled();
  });

  it("envoie les notifications sous la surveillance de Sentry", async () => {
    const response = await call(`Bearer ${SECRET}`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      players: 2,
      sent: 1,
      removed: 0,
      deletedAccounts: 0,
    });
    expect(monitorCron).toHaveBeenCalledOnce();
    expect(siteData.purge).toHaveBeenCalledOnce();
    expect(deliverSiteEmails).toHaveBeenCalledOnce();
  });
});
