import type { Metadata } from "next";
import { MaterialsTab } from "@/features/projects/record-tabs";

export const metadata: Metadata = { title: "Project materials" };

export default function Page() {
  return <MaterialsTab />;
}
