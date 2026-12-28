import type { APIRoute } from "astro";
import { blasonMuet } from "../../../lib/blason";
import { CLUBS, type ClubDuSite } from "../../../lib/catalogue";

export const getStaticPaths = () =>
  CLUBS.map((club) => ({ params: { id: club.muet }, props: { club } }));

export const GET: APIRoute<{ club: ClubDuSite }> = ({ props }) =>
  new Response(blasonMuet(props.club));
