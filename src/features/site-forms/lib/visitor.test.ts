import { visitorNetwork } from "./visitor";

describe("réseau d'un visiteur", () => {
  it("garde une IPv4 entière, même écrite en IPv6", () => {
    expect(visitorNetwork("203.0.113.7")).toBe("203.0.113.7");
    expect(visitorNetwork("::ffff:203.0.113.7")).toBe("203.0.113.7");
  });

  it("réduit une IPv6 à son réseau, que l'abonné ne choisit pas", () => {
    expect(visitorNetwork("2001:db8:1:2:aaaa::1")).toBe("2001:db8:1:2");
    expect(visitorNetwork("2001:db8:1:2:b:c:d:e")).toBe("2001:db8:1:2");
    expect(visitorNetwork("2001:db8::1")).toBe("2001:db8:0:0");
  });

  it("laisse passer une valeur inconnue", () => {
    expect(visitorNetwork("inconnue")).toBe("inconnue");
  });
});
