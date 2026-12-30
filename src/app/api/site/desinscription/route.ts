import {
  unsubscribeRedirect,
  unsubscribeResponse,
} from "@/features/site-forms/server";

/** Désinscription en un clic depuis la messagerie : voir docs/site.md. */
export function POST(request: Request) {
  return unsubscribeResponse(request);
}

export function GET(request: Request) {
  return unsubscribeRedirect(request);
}
