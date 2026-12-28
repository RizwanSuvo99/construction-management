import type { Metadata } from "next";
import { BudgetTab } from "@/features/projects/budget-tab";

export const metadata: Metadata = { title: "Project budget" };

export default function Page() {
  return <BudgetTab />;
}
