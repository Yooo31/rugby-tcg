import type { Metadata } from "next";
import { Suspense } from "react";
import { WaitlistLink } from "@/features/site-forms";

export const metadata: Metadata = {
  title: "Confirmer mon adresse",
  robots: { index: false },
  // Le jeton est dans l'adresse : il ne part vers aucun autre site.
  referrer: "no-referrer",
};

export default function ConfirmWaitlistPage(
  props: PageProps<"/pre-inscription/confirmer">,
) {
  return (
    <Suspense>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({
  searchParams,
}: PageProps<"/pre-inscription/confirmer">) {
  const { jeton } = await searchParams;
  return <WaitlistLink purpose="confirm" token={String(jeton ?? "")} />;
}
