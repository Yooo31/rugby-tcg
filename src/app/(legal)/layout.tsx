import { BrandLink } from "@/components/layout/BrandLink";
import { LegalLinks } from "@/features/legal";

/** Pages légales : lisibles avec ou sans compte. */
export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-8 px-4 py-10">
      <BrandLink />
      <main className="panel p-6">{children}</main>
      <LegalLinks className="text-chalk-muted flex justify-center text-xs" />
    </div>
  );
}
