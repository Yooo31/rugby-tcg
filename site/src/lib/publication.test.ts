import { describe, expect, it } from "vitest";
import { cheminsSi, dateLongue, publiable } from "./publication";

const essaye = { nom: "A", essaye: true };
const jamaisEssaye = { nom: "B", essaye: false };

describe("publiable", () => {
  it("attend que chaque jeu cité soit essayé", () => {
    expect(publiable([essaye], "ouvert")).toBe(true);
    expect(publiable([essaye, jamaisEssaye], "ouvert")).toBe(false);
  });
  it("attend l'ouverture du jeu", () => {
    expect(publiable([essaye], "annonce")).toBe(false);
    expect(publiable([essaye], "sans-date")).toBe(false);
  });
  it("refuse une liste vide", () => {
    expect(publiable([], "ouvert")).toBe(false);
  });
});

it("ne donne aucun chemin à une page retenue", () => {
  expect(cheminsSi(false)).toEqual([]);
  expect(cheminsSi(true)).toHaveLength(1);
});

it("écrit la date en toutes lettres", () => {
  expect(dateLongue("2026-11-17")).toBe("17 novembre 2026");
});
