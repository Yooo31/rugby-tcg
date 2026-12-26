import type { Redirect } from "next/dist/lib/load-custom-routes";

/**
 * Adresses d'avant la coquille à trois onglets : liens partagés, favoris et
 * notifications déjà envoyées. Provisoires (307) : un navigateur garderait une
 * redirection définitive pour toujours.
 */
export const LEGACY_REDIRECTS: readonly Redirect[] = [
  { source: "/boosters", destination: "/", permanent: false },
  { source: "/missions", destination: "/", permanent: false },
  { source: "/collection", destination: "/classeur", permanent: false },
  { source: "/albums", destination: "/classeur", permanent: false },
  {
    source: "/albums/:albumId",
    destination: "/classeur/:albumId",
    permanent: false,
  },
];
