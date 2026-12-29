import { siteEmailData } from "@/data/server";
import { confirmWaitlistAction, leaveWaitlistByLinkAction } from "./actions";
import { unsubscribeRedirect, unsubscribeResponse } from "./unsubscribe";

vi.mock("server-only", () => ({}));
vi.mock("@/data/server", () => ({
  siteEmailData: { confirm: vi.fn(async () => true), leave: vi.fn() },
}));

const TOKEN = "11111111-1111-4111-8111-111111111111";
const form = (jeton: string) => {
  const data = new FormData();
  data.set("token", jeton);
  return data;
};
const oneClick = (jeton: string) =>
  new Request(`https://app.test/api/site/desinscription?token=${jeton}`, {
    method: "POST",
  });

describe("liens des e-mails", () => {
  beforeEach(() => vi.clearAllMocks());

  it("confirme, ou dit que le lien n'est plus valable", async () => {
    expect(await confirmWaitlistAction("idle", form(TOKEN))).toBe("done");
    vi.mocked(siteEmailData.confirm).mockResolvedValueOnce(false);
    expect(await confirmWaitlistAction("idle", form(TOKEN))).toBe("invalid");
    expect(await confirmWaitlistAction("idle", form("abîmé"))).toBe("invalid");
    expect(siteEmailData.confirm).toHaveBeenCalledTimes(2);
  });

  it("désinscrit depuis la page ou en un clic, sans rien dire du jeton", async () => {
    expect(await leaveWaitlistByLinkAction("idle", form(TOKEN))).toBe("done");
    expect(await leaveWaitlistByLinkAction("idle", form("x"))).toBe("invalid");
    expect((await unsubscribeResponse(oneClick(TOKEN))).status).toBe(204);
    expect((await unsubscribeResponse(oneClick("x"))).status).toBe(204);
    expect(vi.mocked(siteEmailData.leave).mock.calls).toEqual([
      [TOKEN],
      [TOKEN],
    ]);
  });

  it("ne désinscrit personne à la simple ouverture du lien", () => {
    const response = unsubscribeRedirect(oneClick(TOKEN));
    expect(response.headers.get("location")).toBe(
      `https://app.test/pre-inscription/quitter?token=${TOKEN}`,
    );
    expect(siteEmailData.leave).not.toHaveBeenCalled();
  });
});
