import type { Metadata } from "next";
import { WorkforceTab } from "@/features/projects/record-tabs";

export const metadata: Metadata = { title: "Project workforce" };

export default function Page() {
  return <WorkforceTab />;
}
