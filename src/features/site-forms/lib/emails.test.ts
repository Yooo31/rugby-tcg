import {
  acknowledgementEmail,
  campaignEmail,
  canLaunch,
  confirmationEmail,
  emailLinks,
  parseCampaign,
  requestAlertEmail,
} from "./emails";

const REQUEST = {
  kind: "club",
  organisation: "Colomiers Rugby",
  name: "Léa",
  role: "Présidente",
  topic: "logo",
  email: "lea@club.fr",
  message: "Bonjour",
};
const PARTNER = { ...REQUEST, kind: "partner", role: null, topic: null };
const CONTEXT = {
  launchDay: "1er février 2027",
  clubCount: 371,
  gameUrl: "https://app.test",
  siteUrl: "https://site.test",
  leaveHref: "https://app.test/quitter",
};

describe("e-mails du site", () => {
  it("met le jeton dans chaque lien", () => {
    const links = emailLinks("https://app.test", "abc");
    expect(Object.values(links)).toEqual([
      "https://app.test/pre-inscription/confirmer?jeton=abc",
      "https://app.test/pre-inscription/quitter?jeton=abc",
      "https://app.test/api/site/desinscription?jeton=abc",
    ]);
    expect(confirmationEmail(links.confirm).button?.href).toBe(links.confirm);
  });

  it("n'a rien d'un visiteur dans l'accusé de réception", () => {
    expect(acknowledgementEmail()).toEqual(acknowledgementEmail());
    expect(acknowledgementEmail.length).toBe(0);
  });

  it("détaille une demande seule, compte les autres", () => {
    const one = requestAlertEmail([REQUEST], "https://app.test/admin/site");
    expect(one.subject).toBe("Club : Colomiers Rugby");
    expect(one.paragraphs.join()).toMatch(/logo[^]*Présidente[^]*Bonjour/);
    const bare = requestAlertEmail([{ ...PARTNER, message: "" }], "https://a");
    expect(bare.paragraphs).toEqual(["Partenaire", "Léa\nlea@club.fr"]);
    const many = requestAlertEmail([REQUEST, PARTNER], "https://a");
    expect(many.subject).toContain("2 demandes");
    expect(many.paragraphs.join()).not.toContain("Bonjour");
  });

  it("donne toujours un lien pour se désinscrire", () => {
    for (const campaign of ["date", "release"] as const)
      expect(campaignEmail(campaign, CONTEXT).footerLink?.href).toBe(
        CONTEXT.leaveHref,
      );
    expect(campaignEmail("date", CONTEXT).subject).toContain("1er février");
    expect(campaignEmail("release", CONTEXT).button?.href).toContain(
      "https://app.test/inscription",
    );
  });

  it("annonce la date avant la sortie, la sortie à partir du jour dit", () => {
    const launchAt = new Date("2027-02-01T00:00:00+01:00");
    const before = new Date(launchAt.getTime() - 1);
    expect(canLaunch("date", before, launchAt)).toBe(true);
    expect(canLaunch("release", before, launchAt)).toBe(false);
    expect(canLaunch("date", launchAt, launchAt)).toBe(false);
    expect(canLaunch("release", launchAt, launchAt)).toBe(true);
    expect(parseCampaign("release")).toBe("release");
    expect(parseCampaign("pub")).toBeNull();
  });
});
