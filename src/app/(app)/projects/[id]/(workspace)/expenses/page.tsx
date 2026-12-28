import type { Metadata } from "next";
import { ProjectExpenses } from "@/features/projects/expense-tabs";

export const metadata: Metadata = { title: "Project expenses" };

export default function Page() {
  return <ProjectExpenses />;
}
