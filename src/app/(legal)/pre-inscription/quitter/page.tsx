import type { Metadata } from "next";
import { Suspense } from "react";
import { WaitlistLink } from "@/features/site-forms";

export const metadata: Metadata = {
  title: "Se désinscrire",
  robots: { index: false },
  // Le jeton est dans l'adresse : il ne part vers aucun autre site.
  referrer: "no-referrer",
};

export default function LeaveWaitlistPage(
  props: PageProps<"/pre-inscription/quitter">,
) {
  return (
    <Suspense>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({
  searchParams,
}: PageProps<"/pre-inscription/quitter">) {
  const { token } = await searchParams;
  return <WaitlistLink purpose="leave" token={String(token ?? "")} />;
}
