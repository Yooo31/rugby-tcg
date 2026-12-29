import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Geist } from "next/font/google";
import { Suspense } from "react";
import { StatusBand } from "@/components/layout/StatusBand";
import { ServiceWorkerRegistration } from "@/components/layout/ServiceWorkerRegistration";
import { MeasureBanner } from "@/features/measure";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const barlowCondensed = Barlow_Condensed({
  variable: "--font-barlow-condensed",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  style: ["normal", "italic"],
});

const APP_NAME = "Rugby TCG";

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description:
    "Collectionnez les clubs de rugby français, du Top 14 à la Fédérale 3.",
  applicationName: APP_NAME,
  icons: { apple: "/icons/apple-touch-icon.png" },
  appleWebApp: {
    capable: true,
    title: APP_NAME,
    // Pas `black-translucent` : iOS 26 floute alors le haut du jeu et raccourcit
    // la fenêtre (voir `globals.css`). iOS lit ce réglage à l'installation : une
    // icône déjà posée garde l'ancien tant qu'on ne l'a pas retirée puis remise.
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#05090d",
  colorScheme: "dark",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${barlowCondensed.variable} antialiased`}
    >
      <body>
        <StatusBand />
        {/* Lit l'adresse de la page, connue seulement à la requête. En tête : le
            clavier et les lecteurs d'écran y passent d'abord. */}
        <Suspense fallback={null}>
          <MeasureBanner />
        </Suspense>
        {children}
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
