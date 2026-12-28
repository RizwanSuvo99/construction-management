import type { Metadata } from "next";
import { ExpenseDetail } from "@/features/expenses/expense-detail";

export const metadata: Metadata = { title: "Expense" };

export default function Page() {
  return <ExpenseDetail />;
}
