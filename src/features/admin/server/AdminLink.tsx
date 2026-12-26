import "server-only";
import { ShieldCheck } from "lucide-react";
import { RowLink } from "@/components/ui/row-link";
import { isCurrentUserAdmin } from "./guard";

/** Lien vers l'administration, montré aux seuls administrateurs (l'accès est revérifié là-bas). */
export async function AdminLink() {
  if (!(await isCurrentUserAdmin())) return null;
  return (
    <RowLink href="/admin">
      <ShieldCheck aria-hidden className="size-5" />
      Administration
    </RowLink>
  );
}
