import type { Metadata } from "next";
import { ActivityTab } from "@/features/projects/record-tabs";

export const metadata: Metadata = { title: "Project activity" };

export default function Page() {
  return <ActivityTab />;
}
