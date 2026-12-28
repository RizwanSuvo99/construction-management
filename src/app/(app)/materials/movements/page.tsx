import type { Metadata } from "next";
import { MovementsPage } from "@/features/materials/movements";

export const metadata: Metadata = { title: "Material movements" };

export default function Page() {
  return <MovementsPage />;
}
