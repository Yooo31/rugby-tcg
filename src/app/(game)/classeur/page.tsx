import type { Metadata } from "next";
import { BinderScreen } from "@/features/binder";

export const metadata: Metadata = { title: "Classeur" };

export default function BinderPage() {
  return <BinderScreen />;
}
