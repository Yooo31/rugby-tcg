import {
  choiceCookie,
  isMeasured,
  measuredUrl,
  readChoice,
  pauseMeasure,
  renewChoice,
  startMeasure,
  trackEvent,
  trackPage,
} from "./measure";

const ID = "G-TEST";
const googleScripts = () =>
  document.head.querySelectorAll('script[src*="googletagmanager.com"]');
const sent = () =>
  (
    (window as unknown as { dataLayer?: ArrayLike<unknown>[] }).dataLayer ?? []
  ).map((command) => Array.from(command));

const isPaused = () => Reflect.get(window, `ga-disable-${ID}`);

/** Cookies tenus par le test : jsdom refuse ceux d'un autre domaine. */
function fakeCookies(initial: string) {
  let current = initial;
  const written: string[] = [];
  vi.spyOn(document, "cookie", "get").mockImplementation(() => current);
  vi.spyOn(document, "cookie", "set").mockImplementation((cookie) => {
    written.push(cookie);
  });
  return {
    written,
    set: (cookies: string) => {
      current = cookies;
    },
  };
}
afterEach(() => vi.restoreAllMocks());

describe("mesure d'audience", () => {
  it("ne concerne que le vrai domaine, une fois l'identifiant connu", () => {
    expect(isMeasured("rugby-tcg.fr", ID)).toBe(true);
    expect(isMeasured("app.rugby-tcg.fr", ID)).toBe(true);
    expect(isMeasured("rugby-tcg.fr", "")).toBe(false);
    expect(isMeasured("localhost", ID)).toBe(false);
    expect(isMeasured("rugby-tcg.vercel.app", ID)).toBe(false);
    expect(isMeasured("faux-rugby-tcg.fr", ID)).toBe(false);
  });

  it("garde le choix six mois, pour le jeu et le site", () => {
    expect(choiceCookie("denied", 1000)).toContain(
      "mesure=denied.1000; domain=rugby-tcg.fr; path=/; max-age=15724800",
    );
    expect(readChoice("a=1; mesure=denied.1000; b=2")).toBe("denied");
    expect(readChoice("mesure=granted.1000")).toBe("granted");
    expect(readChoice("mesure=autre")).toBeNull();
    expect(readChoice("")).toBeNull();
  });

  it("renouvelle le cookie sans dépasser six mois depuis le choix", () => {
    const { written, set } = fakeCookies("mesure=granted.1000");
    renewChoice(1000 + 100 * 86_400);
    expect(written).toEqual([
      expect.stringContaining(
        `mesure=granted.1000; domain=rugby-tcg.fr; path=/; max-age=${82 * 86_400}`,
      ),
    ]);
    set("");
    renewChoice();
    expect(written).toHaveLength(1);
  });

  it("n'envoie que la page et la provenance", () => {
    expect(
      measuredUrl(
        "https://app.rugby-tcg.fr/inscription?parrain=ABC234&utm_source=tiktok#haut",
      ),
    ).toBe("https://app.rugby-tcg.fr/inscription?utm_source=tiktok");
    expect(measuredUrl("https://rugby-tcg.fr/clubs/")).toBe(
      "https://rugby-tcg.fr/clubs/",
    );
  });

  it("ne charge rien avant l'accord, une seule fois après, sans publicité", () => {
    trackEvent("generate_lead");
    expect(sent()).toEqual([]);
    expect(googleScripts()).toHaveLength(0);

    const { written, set } = fakeCookies("mesure=granted.1000");
    startMeasure(ID);
    startMeasure(ID);
    expect(googleScripts()).toHaveLength(1);
    const [consent, , config] = sent();
    expect(consent).toEqual([
      "consent",
      "default",
      expect.objectContaining({ ad_storage: "denied", ad_user_data: "denied" }),
    ]);
    expect(config).toEqual([
      "config",
      ID,
      expect.objectContaining({
        send_page_view: false,
        allow_google_signals: false,
      }),
    ]);

    vi.spyOn(document, "referrer", "get").mockReturnValue(
      "https://app.rugby-tcg.fr/inscription?parrain=ABC234",
    );
    trackPage(ID);
    trackEvent("generate_lead", ID);
    expect(sent().slice(-3)).toEqual([
      [
        "set",
        {
          page_location: window.location.href,
          page_referrer: "https://app.rugby-tcg.fr/inscription",
        },
      ],
      ["event", "page_view"],
      ["event", "generate_lead"],
    ]);

    // Accord retiré dans un autre onglet : celui-ci s'arrête et efface aussi.
    set("_ga=1; _ga_TEST=2; mesure=denied.2000");
    const count = sent().length;
    trackPage(ID);
    trackEvent("generate_lead", ID);
    expect(sent()).toHaveLength(count);
    expect(isPaused()).toBe(true);
    expect(written.slice(0, 2)).toEqual([
      "_ga=; domain=rugby-tcg.fr; path=/; max-age=0",
      "_ga_TEST=; domain=rugby-tcg.fr; path=/; max-age=0",
    ]);
  });

  it("se suspend sur les pages de l'équipe, et reprend", () => {
    startMeasure(ID);
    expect(isPaused()).toBe(false);
    pauseMeasure(ID);
    expect(isPaused()).toBe(true);
  });
});
