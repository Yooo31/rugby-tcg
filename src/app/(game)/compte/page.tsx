import type { Metadata } from "next";
import { Suspense } from "react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { PaperSection } from "@/components/ui/paper-section";
import { SoundToggle } from "@/components/ui/sound-toggle";
import { RowLink } from "@/components/ui/row-link";
import { CATALOG_SEASON } from "@/data";
import { AdminLink } from "@/features/admin/server";
import { DeleteAccountForm, SignOutButton } from "@/features/auth";
import { requireAuthUser } from "@/features/auth/server";
import { UsernameSettings } from "@/features/game";
import { InstallAppCard } from "@/features/install";
import { LegalLinks } from "@/features/legal";
import { NotificationsToggle } from "@/features/notifications";
import { CosmeticSettings } from "@/features/shop";
import { ReferralPanel } from "@/features/referral/server";
import { VipSettings } from "@/features/vip";
import { UPDATE_PASSWORD_PATH } from "@/lib/supabase/routes";

export const metadata: Metadata = { title: "Compte" };

/** Adresse du joueur : lue dans la session, donc rendue à la requête. */
async function AccountEmail() {
  const user = await requireAuthUser();
  return (
    <p className="text-ink-muted truncate text-sm">
      <span className="sr-only">Adresse e-mail : </span>
      {user.email ?? "Adresse inconnue"}
    </p>
  );
}

export default function AccountPage() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <ScreenHeader title="Compte" back="/club" />

      <PaperSection title="Votre licence">
        <UsernameSettings />
        <Suspense fallback={<div className="skeleton h-5 w-2/3" />}>
          <AccountEmail />
        </Suspense>
        <VipSettings />
        <RowLink href={UPDATE_PASSWORD_PATH}>Changer de mot de passe</RowLink>
        <Suspense fallback={null}>
          <AdminLink />
        </Suspense>
        <SignOutButton />
      </PaperSection>

      <InstallAppCard />

      <PaperSection title="Notifications">
        <NotificationsToggle />
      </PaperSection>

      <PaperSection title="Son">
        <SoundToggle />
      </PaperSection>

      <PaperSection title="Parrainage">
        <Suspense fallback={<div className="skeleton h-40" />}>
          <ReferralPanel />
        </Suspense>
      </PaperSection>

      <PaperSection title="Cosmétiques équipés">
        <CosmeticSettings />
      </PaperSection>

      <PaperSection title="Vos données">
        <RowLink href="/compte/donnees" download>
          Télécharger mes données
        </RowLink>
        <LegalLinks className="text-ink-muted text-sm" />
        <DeleteAccountForm />
      </PaperSection>

      <p className="text-center text-xs text-pretty">
        Données des clubs, saison {CATALOG_SEASON} :{" "}
        <a
          href="https://fr.wikipedia.org/wiki/Championnat_de_France_de_rugby_%C3%A0_XV"
          className="underline underline-offset-2"
          rel="noreferrer"
          target="_blank"
        >
          Wikipédia
        </a>{" "}
        (CC BY-SA 4.0) et Wikidata. Blasons générés, sans lien avec les logos
        officiels.
      </p>
    </div>
  );
}
