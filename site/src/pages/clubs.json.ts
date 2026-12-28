import type { APIRoute } from "astro";
import type { Club } from "../lib/club";
import { CLUBS } from "../lib/catalogue";

/** Les clubs pour la recherche et les jeux, sans les champs réservés à la construction. */
export const GET: APIRoute = () =>
  Response.json(
    CLUBS.map((club): Club => {
      const { id, nom, ville, departement, region, regionSlug } = club;
      const { rang, division, couleurs, cles, muet, neutre } = club;
      return {
        id,
        nom,
        ville,
        departement,
        region,
        regionSlug,
        rang,
        division,
        couleurs,
        cles,
        muet,
        neutre,
      };
    }),
  );
