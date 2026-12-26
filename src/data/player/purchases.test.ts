import { WELCOME_OFFER } from "@/domain";
import { EMPTY_PLAYER_RECORD, type PlayerRecord } from "./repository";
import { creditPayment } from "./purchases";

const AT = new Date("2026-12-01T10:00:00Z").getTime();
const DAY_MS = 24 * 60 * 60 * 1000;
const SEASON = "0b6c1f0e-8a3c-4f1d-9a52-2e7d3c4b5a69";

function payment(priceCents: number) {
  return { reference: "cs_1", priceCents };
}

describe("crédit d'un paiement", () => {
  it("ajoute les lingots d'un paquet et consigne l'achat", () => {
    const change = creditPayment(
      EMPTY_PLAYER_RECORD,
      { kind: "ingots", id: "bag" },
      payment(599),
      AT,
    );
    expect(change.result).toBe("credited");
    expect(change.record.wallet.ingots).toBe(700);
    expect(change.events).toEqual([
      {
        type: "ingots-purchased",
        packId: "bag",
        ingots: 700,
        priceCents: 599,
        reference: "cs_1",
      },
    ]);
  });

  it("garde le prix réellement payé (promotion)", () => {
    const change = creditPayment(
      EMPTY_PLAYER_RECORD,
      { kind: "ingots", id: "bag" },
      payment(420),
      AT,
    );
    expect(change.events?.[0]).toMatchObject({ priceCents: 420 });
  });

  it("prolonge le pass VIP à la suite de la période en cours", () => {
    const vip: PlayerRecord = {
      ...EMPTY_PLAYER_RECORD,
      vipMemberships: [{ startsAt: AT - DAY_MS, endsAt: AT + DAY_MS }],
    };
    const change = creditPayment(
      vip,
      { kind: "vip", id: "vip-month" },
      payment(599),
      AT,
    );
    expect(change.result).toBe("credited");
    const added = change.record.vipMemberships.at(-1);
    expect(added?.startsAt).toBe(AT + DAY_MS);
    expect(change.events?.[0]).toMatchObject({
      type: "vip-granted",
      purchase: { offerId: "vip-month", priceCents: 599, reference: "cs_1" },
    });
  });

  it("donne la voie payante de la saison, une seule fois", () => {
    const product = { kind: "season-pass", id: SEASON } as const;
    const change = creditPayment(
      EMPTY_PLAYER_RECORD,
      product,
      payment(599),
      AT,
    );
    expect(change.result).toBe("credited");
    expect(change.record.seasonPasses).toEqual([SEASON]);
    expect(change.events).toEqual([
      {
        type: "season-pass-purchased",
        seasonId: SEASON,
        priceCents: 599,
        reference: "cs_1",
      },
    ]);
    const again = creditPayment(change.record, product, payment(599), AT);
    expect(again.result).toBe("refused");
    expect(again.record).toBe(change.record);
    expect(again.events ?? []).toEqual([]);
  });

  it("donne l'offre de bienvenue une seule fois : lingots et jours de VIP", () => {
    const product = { kind: "welcome", id: WELCOME_OFFER.id } as const;
    const change = creditPayment(
      EMPTY_PLAYER_RECORD,
      product,
      payment(WELCOME_OFFER.priceCents),
      AT,
    );
    expect(change.result).toBe("credited");
    expect(change.record.wallet.ingots).toBe(WELCOME_OFFER.ingots);
    expect(change.record.welcomeOfferTaken).toBe(true);
    expect(change.record.vipMemberships).toEqual([
      { startsAt: AT, endsAt: AT + WELCOME_OFFER.vipDays * DAY_MS },
    ]);
    // Les jours de VIP sont compris dans le prix : 0 au revenu.
    expect(change.events?.[1]).toMatchObject({
      type: "vip-granted",
      purchase: { priceCents: 0, reference: "cs_1" },
    });
    expect(creditPayment(change.record, product, payment(299), AT).result).toBe(
      "refused",
    );
  });

  it("rachète sans limite les produits qui ne sont pas uniques", () => {
    const once = creditPayment(
      EMPTY_PLAYER_RECORD,
      { kind: "ingots", id: "handful" },
      payment(199),
      AT,
    );
    const twice = creditPayment(
      once.record,
      { kind: "ingots", id: "handful" },
      payment(199),
      AT,
    );
    expect(twice.result).toBe("credited");
    expect(twice.record.wallet.ingots).toBe(400);
  });
});
