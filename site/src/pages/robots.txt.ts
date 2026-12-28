import type { APIRoute } from "astro";
import { ADRESSE } from "../lib/adresse";
import { robotsTxt } from "../lib/robots";

export const GET: APIRoute = () => new Response(robotsTxt(new URL(ADRESSE)));
