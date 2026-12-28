import type { Metadata } from "next";
import { CategoryDetail } from "@/features/expenses/category-detail";

export const metadata: Metadata = { title: "Category expenses" };

export default function Page() {
  return <CategoryDetail />;
}
