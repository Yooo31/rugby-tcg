import type { Metadata } from "next";
import { TourScreen } from "@/features/tour";

export const metadata: Metadata = { title: "Le Tour" };

export default function TourPage() {
  return <TourScreen />;
}
