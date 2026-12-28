import type { Metadata } from "next";
import { ProjectCategoryExpenses } from "@/features/projects/expense-tabs";

export const metadata: Metadata = { title: "Category expenses" };

export default function Page() {
  return <ProjectCategoryExpenses />;
}
