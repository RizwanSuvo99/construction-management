import type { Metadata } from "next";
import { OverviewTab } from "@/features/projects/overview-tab";

export const metadata: Metadata = { title: "Project" };

export default function Page() {
  return <OverviewTab />;
}
