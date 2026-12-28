import type { Metadata } from "next";
import { SuppliersTab } from "@/features/projects/record-tabs";

export const metadata: Metadata = { title: "Project suppliers" };

export default function Page() {
  return <SuppliersTab />;
}
