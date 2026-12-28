import type { Metadata } from "next";
import { PaymentsTab } from "@/features/projects/record-tabs";

export const metadata: Metadata = { title: "Project payments" };

export default function Page() {
  return <PaymentsTab />;
}
