import type { Metadata } from "next";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { UpdatePasswordForm } from "@/features/auth";

export const metadata: Metadata = { title: "Mot de passe" };

export default function UpdatePasswordPage() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <ScreenHeader title="Mot de passe" back="/compte" />
      <section className="paper p-4">
        <UpdatePasswordForm />
      </section>
    </div>
  );
}
