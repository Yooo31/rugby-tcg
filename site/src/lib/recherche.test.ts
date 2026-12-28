import { describe, expect, it } from "vitest";
import { club } from "./essai";
import { chercher } from "./recherche";

const clubs = [
  club("a", { nom: "Avenir castanéen", ville: "Castanet-Tolosan", rang: 6 }),
  club("b", { nom: "Saint-Jean-de-Luz OR", ville: "Saint-Jean-de-Luz" }),
  club("c", { nom: "US Toulouges", ville: "Toulouges", rang: 7 }),
  club("d", { nom: "Stade toulousain", ville: "Toulouse" }),
];
const noms = (saisie: string) => chercher(clubs, saisie, 5).map((c) => c.id);

describe("chercher", () => {
  it("ignore les accents, la casse et les traits d'union", () => {
    expect(noms("CASTANEEN")).toEqual(["a"]);
    expect(noms("castanet tolosan")).toEqual(["a"]);
  });
  it("comprend « st » pour « saint »", () => {
    expect(noms("st jean")).toEqual(["b"]);
  });
  it("met d'abord ce qui commence par la saisie", () => {
    expect(noms("toulou")).toEqual(["d", "c"]);
  });
  it("trouve par sigle, département ou numéro", () => {
    const autres = [
      club("lourdes", {
        nom: "FC Lourdes",
        ville: "Lourdes",
        cles: "FCL 65 Hautes-Pyrénées",
      }),
      club("lyon", { nom: "Lyon OU", ville: "Lyon", cles: "LOU 69 Rhône" }),
    ];
    const premiers = (s: string) => chercher(autres, s, 5).map((c) => c.id);
    expect(premiers("lou")).toEqual(["lyon", "lourdes"]);
    expect(premiers("hautes pyrenees")).toEqual(["lourdes"]);
    expect(premiers("69")).toEqual(["lyon"]);
  });
  it("ignore le mot « rugby » en trop", () => {
    expect(noms("stade toulousain rugby")).toEqual(["d"]);
  });
  it("ne renvoie rien pour une saisie vide ou inconnue", () => {
    expect(noms("  ")).toEqual([]);
    expect(noms("zzz")).toEqual([]);
  });
});
