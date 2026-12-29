/**
 * Installer le jeu sur l'écran d'accueil (application web, « PWA »).
 * Android et Chrome proposent une invite native ; ailleurs, le joueur passe
 * par le menu de son navigateur. Sur iPhone, c'est aussi la condition pour
 * recevoir les notifications.
 */

import { isAndroidDevice, isIosDevice, type Device } from "@/lib/device";

export type InstallMode =
  /** Déjà ouvert en mode application : rien à proposer. */
  | "installed"
  /** Le navigateur a fourni une invite d'installation. */
  | "prompt"
  /** Téléphone ou tablette sans invite : marche à suivre (`installGuide`). */
  | "guide"
  /** Navigateur de bureau sans invite. */
  | "unavailable";

interface InstallContext extends Device {
  readonly isStandalone: boolean;
  readonly hasPrompt: boolean;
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
export function installGuide(device: Device): InstallGuide | null {
  const { userAgent } = device;
  const isIos = isIosDevice(device);
  if (!isIos && !isAndroidDevice(device)) return null;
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
