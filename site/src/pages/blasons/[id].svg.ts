import type { APIRoute } from "astro";
import { blason } from "../../lib/blason";
import { CLUBS, type ClubDuSite } from "../../lib/catalogue";

export const getStaticPaths = () =>
  CLUBS.map((club) => ({ params: { id: club.id }, props: { club } }));

export const GET: APIRoute<{ club: ClubDuSite }> = ({ props }) =>
  new Response(blason(props.club));
