import type { Metadata } from "next";
import { MaterialsPage } from "@/features/materials/materials-page";

export const metadata: Metadata = { title: "Material catalog" };

export default function Page() {
  return <MaterialsPage />;
}
