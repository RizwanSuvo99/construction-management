import type { Metadata } from "next";
import { ReportPage } from "@/features/reports/reports-page";

export const metadata: Metadata = { title: "Report" };

export default function Page() {
  return <ReportPage />;
}
