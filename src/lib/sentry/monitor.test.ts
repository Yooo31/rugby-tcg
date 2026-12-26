import * as Sentry from "@sentry/nextjs";
import { monitorCron, NOTIFICATIONS_MONITOR } from "./monitor";

vi.mock("@sentry/nextjs", () => ({
  captureCheckIn: vi.fn(() => "passage-1"),
  flush: vi.fn(async () => true),
}));

const checkIns = () =>
  vi.mocked(Sentry.captureCheckIn).mock.calls.map(([checkIn]) => checkIn);

describe("surveillance d'une tâche planifiée", () => {
  beforeEach(() => vi.clearAllMocks());

  it("annonce le passage, le conclut en succès sur une réponse 2xx, puis envoie", async () => {
    const response = await monitorCron(NOTIFICATIONS_MONITOR, async () =>
      Response.json({ sent: 1 }),
    );
    expect(response.status).toBe(200);
    expect(checkIns()).toEqual([
      { monitorSlug: "notifications", status: "in_progress" },
      expect.objectContaining({
        checkInId: "passage-1",
        monitorSlug: "notifications",
        status: "ok",
        duration: expect.any(Number) as number,
      }),
    ]);
    expect(Sentry.captureCheckIn).toHaveBeenCalledWith(
      expect.anything(),
      NOTIFICATIONS_MONITOR.config,
    );
    expect(Sentry.flush).toHaveBeenCalledOnce();
  });

  it("conclut en échec une réponse d'erreur, sans la changer", async () => {
    const response = await monitorCron(
      NOTIFICATIONS_MONITOR,
      async () => new Response("Clés absentes.", { status: 503 }),
    );
    expect(response.status).toBe(503);
    expect(checkIns().at(-1)).toMatchObject({ status: "error" });
    expect(Sentry.flush).toHaveBeenCalledOnce();
  });

  it("conclut en échec une erreur levée, puis la relance", async () => {
    const failure = new Error("Base injoignable");
    await expect(
      monitorCron(NOTIFICATIONS_MONITOR, () => Promise.reject(failure)),
    ).rejects.toBe(failure);
    expect(checkIns().at(-1)).toMatchObject({ status: "error" });
    expect(Sentry.flush).toHaveBeenCalledOnce();
  });

  it("suit le planning de pg_cron (toutes les 15 minutes, en UTC)", () => {
    expect(NOTIFICATIONS_MONITOR.config.schedule).toEqual({
      type: "crontab",
      value: "*/15 * * * *",
    });
    expect(NOTIFICATIONS_MONITOR.config.timezone).toBe("Etc/UTC");
  });
});
