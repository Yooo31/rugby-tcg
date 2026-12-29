import { emailHtml, emailText } from "./template";

const CONTENT = {
  subject: "Objet",
  preview: "Aperçu",
  title: "Titre <b>",
  paragraphs: ["Ligne 1\nLigne 2", `<img src=x onerror="alert('1')"> & fin`],
  button: { label: "Ouvrir", href: "https://rugby.test/?a=1&b=2" },
  footer: ["Pied"],
  footerLink: { label: "Quitter", href: "https://rugby.test/quitter" },
};

describe("modèle d'e-mail", () => {
  it("n'exécute jamais ce qu'un visiteur a écrit", () => {
    const html = emailHtml(CONTENT);
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<b>");
    expect(html).toContain("Ligne 1<br>Ligne 2");
    expect(html).toContain('href="https://rugby.test/?a=1&amp;b=2"');
  });

  it("donne une version texte avec les mêmes liens", () => {
    const text = emailText(CONTENT);
    expect(text).toContain("Ouvrir : https://rugby.test/?a=1&b=2");
    expect(text).toContain("Quitter : https://rugby.test/quitter");
    const bare = { ...CONTENT, button: undefined, footerLink: undefined };
    expect(emailText(bare)).not.toContain("https://");
    expect(emailHtml(bare)).not.toContain("<a ");
  });
});
