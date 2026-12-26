import type { Metadata } from "next";
import { ClubScreen } from "@/features/club";

export const metadata: Metadata = { title: "Mon club" };

export default function ClubPage() {
  return <ClubScreen />;
}
