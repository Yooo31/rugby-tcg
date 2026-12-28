import { afterEach, describe, expect, it, vi } from "vitest";
import { envoyer } from "./envoi";

const repondre = (corps: object, status: number) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(corps, { status })),
  );
const valeurs = new FormData();
valeurs.set("email", "lea+rugby@test.fr");

describe("envoi d'un formulaire", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("envoie les champs et confirme la réception", async () => {
    repondre({ ok: true }, 200);
    expect(await envoyer("https://jeu.test", valeurs)).toEqual({
      etat: "recu",
    });
    const [, options] = vi.mocked(fetch).mock.calls[0]!;
    expect(String(options?.body)).toBe("email=lea%2Brugby%40test.fr");
  });

  it("rend les erreurs de chaque champ", async () => {
    repondre({ error: "fields", fields: { email: "Incomplète." } }, 400);
    expect(await envoyer("https://jeu.test", valeurs)).toEqual({
      etat: "champs",
      champs: { email: "Incomplète." },
    });
  });

  it("explique un refus, une panne ou une coupure", async () => {
    repondre({}, 429);
    expect(await envoyer("https://jeu.test", valeurs)).toMatchObject({
      message: expect.stringContaining("dix minutes"),
    });
    repondre({}, 500);
    expect((await envoyer("https://jeu.test", valeurs)).etat).toBe("echec");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("réseau")));
    expect((await envoyer("https://jeu.test", valeurs)).etat).toBe("echec");
  });
});
