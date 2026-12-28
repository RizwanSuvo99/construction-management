import type { Metadata } from "next";
import { DocumentsTab } from "@/features/projects/record-tabs";

export const metadata: Metadata = { title: "Project documents" };

export default function Page() {
  return <DocumentsTab />;
}
