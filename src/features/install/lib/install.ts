/**
 * Installer le jeu sur l'écran d'accueil (application web, « PWA »).
 * Android et Chrome proposent une invite native ; ailleurs, le joueur passe
 * par le menu de son navigateur. Sur iPhone, c'est aussi la condition pour
 * recevoir les notifications.
 */

export type InstallMode =
  /** Déjà ouvert en mode application : rien à proposer. */
  | "installed"
  /** Le navigateur a fourni une invite d'installation. */
  | "prompt"
  /** Téléphone ou tablette sans invite : marche à suivre (`installGuide`). */
  | "guide"
  /** Navigateur de bureau sans invite. */
  | "unavailable";

interface InstallContext {
  readonly userAgent: string;
  /** `navigator.maxTouchPoints` : un iPad récent se présente comme un Mac. */
  readonly maxTouchPoints: number;
  readonly isStandalone: boolean;
  readonly hasPrompt: boolean;
}

export function isIosDevice({
  userAgent,
  maxTouchPoints,
}: Pick<InstallContext, "userAgent" | "maxTouchPoints">): boolean {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true;
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1;
}

/** Marche à suivre, selon le navigateur du téléphone. */
export type InstallGuide =
  /** Page ouverte dans Instagram, TikTok… : l'installation y est impossible. */
  | "in-app"
  | "ios-safari"
  /** Chrome, Edge ou Firefox sur iPhone : leur propre bouton Partager. */
  | "ios-other"
  | "samsung"
  | "android";

/** Navigateurs intégrés aux applications, là où s'ouvrent les liens partagés. */
const IN_APP_BROWSER =
  /Instagram|FBAN|FBAV|FB_IAB|BytedanceWebview|musical_ly|TikTok|Snapchat|LinkedInApp|; wv\)/i;

/** La marche à suivre sur cet appareil ; `null` sur un ordinateur. */
export function installGuide(
  device: Pick<InstallContext, "userAgent" | "maxTouchPoints">,
): InstallGuide | null {
  const { userAgent } = device;
  const isIos = isIosDevice(device);
  if (!isIos && !/Android/.test(userAgent)) return null;
  if (IN_APP_BROWSER.test(userAgent)) return "in-app";
  if (isIos)
    return /CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent)
      ? "ios-other"
      : "ios-safari";
  return /SamsungBrowser/.test(userAgent) ? "samsung" : "android";
}

export function installMode(context: InstallContext): InstallMode {
  if (context.isStandalone) return "installed";
  if (context.hasPrompt) return "prompt";
  if (installGuide(context)) return "guide";
  return "unavailable";
}
