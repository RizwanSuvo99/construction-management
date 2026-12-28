import type { Metadata } from "next";
import { FinanceOverview } from "@/features/finance/finance-overview";

export const metadata: Metadata = { title: "Financial overview" };

export default function Page() {
  return <FinanceOverview />;
}
