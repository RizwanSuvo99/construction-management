import type { Metadata } from "next";
import { PurchasesPage } from "@/features/materials/materials-page";

export const metadata: Metadata = { title: "Material purchases" };

export default function Page() {
  return <PurchasesPage />;
}
