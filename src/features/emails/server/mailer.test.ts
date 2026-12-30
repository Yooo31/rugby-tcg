import { reportProblem } from "@/lib/sentry/report";
import { createMailer } from "./mailer";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/sentry/report", () => ({ reportProblem: vi.fn() }));

const fetchMock = vi.fn<typeof fetch>();
const CONTENT = {
  subject: "Objet\nBcc: pirate@test.fr",
  preview: "",
  title: "Titre",
  paragraphs: [],
  footer: [],
};
const send = () =>
  createMailer("contact@test.fr")!.send({
    to: "lea@test.fr",
    content: CONTENT,
    headers: { "List-Unsubscribe": "<https://rugby.test>" },
  });

describe("envoi par Brevo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("BREVO_API_KEY", "clé-secrète");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("reste éteint sans clé", () => {
    vi.stubEnv("BREVO_API_KEY", "");
    expect(createMailer("contact@test.fr")).toBeNull();
  });

  it("envoie les deux versions, avec une adresse de réponse", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({}, { status: 201 }));
    expect(await send()).toBe("sent");
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body).toMatchObject({
      to: [{ email: "lea@test.fr" }],
      replyTo: { email: "contact@test.fr" },
      subject: "Objet Bcc: pirate@test.fr",
      headers: { "List-Unsubscribe": "<https://rugby.test>" },
      textContent: expect.stringContaining("Titre"),
      htmlContent: expect.stringContaining("<html"),
    });
  });

  it("distingue refus, panne et silence, sans signaler l'adresse", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("lea@test.fr", { status: 400 }),
    );
    expect(await send()).toBe("refused");
    fetchMock.mockResolvedValueOnce(new Response("", { status: 429 }));
    expect(await send()).toBe("failed");
    fetchMock.mockResolvedValueOnce(new Response("", { status: 502 }));
    expect(await send()).toBe("unknown");
    fetchMock.mockRejectedValueOnce(new DOMException("", "TimeoutError"));
    expect(await send()).toBe("unknown");
    expect(reportProblem).toHaveBeenCalledTimes(4);
    expect(JSON.stringify(vi.mocked(reportProblem).mock.calls)).not.toContain(
      "lea@",
    );
  });

  it("lit toutes les pages d'adresses bloquées, et s'arrête sur une erreur", async () => {
    const page = (count: number) =>
      Response.json({
        contacts: Array.from({ length: count }, (_, index) => ({
          email: `Bloque${index}@test.fr`,
        })),
      });
    fetchMock.mockResolvedValueOnce(page(100)).mockResolvedValueOnce(page(1));
    const mailer = createMailer("contact@test.fr")!;
    const since = new Date("2027-01-01T00:00:00Z");
    const blocked = await mailer.blockedSince(since);
    expect(blocked).toHaveLength(101);
    expect(blocked[0]).toBe("bloque0@test.fr");
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      "startDate=2027-01-01",
    );
    fetchMock.mockResolvedValueOnce(new Response("", { status: 401 }));
    expect(await mailer.blockedSince(since)).toEqual([]);
  });
});
