import type { Metadata } from "next";
import { MaterialDetail } from "@/features/materials/materials-page";

export const metadata: Metadata = { title: "Material" };

export default function Page() {
  return <MaterialDetail />;
}
