import type { Metadata } from "next";
import { EditProjectPage } from "@/features/projects/project-form";

export const metadata: Metadata = { title: "Edit project" };

export default function Page() {
  return <EditProjectPage />;
}
