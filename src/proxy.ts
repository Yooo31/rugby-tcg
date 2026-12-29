import { NextResponse, type NextRequest } from "next/server";
import { isSimulationOn } from "@/lib/simulation";
import { updateSession } from "@/lib/supabase/proxy";

export function proxy(request: NextRequest) {
  // Serveur simulé des tests de bout en bout : le joueur est simulé, pas de
  // session à vérifier. Jamais en production : `isSimulationOn` y lève une
  // erreur si la variable est posée (voir `@/lib/simulation`).
  if (isSimulationOn(process.env)) return NextResponse.next();
  return updateSession(request);
}

export const config = {
  // Tout sauf les fichiers statiques : ils n'ont pas besoin de session.
  matcher: [
    // `monitoring` : route relais de Sentry, sans session (voir next.config.ts).
    "/((?!_next/static|_next/image|icons/|monitoring|sw\\.js|manifest\\.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|mp3)$).*)",
  ],
};
