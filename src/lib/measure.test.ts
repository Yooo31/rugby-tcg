import {
  choiceCookie,
  isMeasured,
  measuredUrl,
  readChoice,
  startMeasure,
  stopMeasure,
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
    expect(choiceCookie("denied")).toContain(
      "mesure=denied; domain=rugby-tcg.fr",
    );
    expect(choiceCookie("granted")).toContain("max-age=15724800");
    expect(readChoice("a=1; mesure=denied; b=2")).toBe("denied");
    expect(readChoice("mesure=granted")).toBe("granted");
    expect(readChoice("mesure=autre")).toBeNull();
    expect(readChoice("")).toBeNull();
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
        cookie_update: false,
      }),
    ]);

    trackPage();
    trackEvent("generate_lead");
    expect(sent().slice(-2)).toEqual([
      [
        "event",
        "page_view",
        expect.objectContaining({ page_location: window.location.href }),
      ],
      ["event", "generate_lead"],
    ]);
  });

  it("coupe l'envoi et efface les traceurs quand l'accord est retiré", () => {
    const written: string[] = [];
    vi.spyOn(document, "cookie", "get").mockReturnValue(
      "_ga=1; _ga_TEST=2; mesure=granted",
    );
    vi.spyOn(document, "cookie", "set").mockImplementation((cookie) => {
      written.push(cookie);
    });
    stopMeasure(ID);
    expect(Reflect.get(window, `ga-disable-${ID}`)).toBe(true);
    expect(written).toEqual([
      "_ga=; domain=rugby-tcg.fr; path=/; max-age=0",
      "_ga_TEST=; domain=rugby-tcg.fr; path=/; max-age=0",
    ]);
    startMeasure(ID);
    expect(Reflect.get(window, `ga-disable-${ID}`)).toBe(false);
    vi.restoreAllMocks();
  });
});
