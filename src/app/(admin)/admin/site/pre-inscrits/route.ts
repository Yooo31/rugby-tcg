import { waitlistExportResponse } from "@/features/admin/server";

/** Liste des pré-inscrits en CSV, réservée aux administrateurs. */
export function GET() {
  return waitlistExportResponse();
}
