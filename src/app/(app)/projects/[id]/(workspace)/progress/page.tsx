import type { Metadata } from "next";
import { ProgressTab } from "@/features/projects/progress-tab";

export const metadata: Metadata = { title: "Project progress" };

export default function Page() {
  return <ProgressTab />;
}
