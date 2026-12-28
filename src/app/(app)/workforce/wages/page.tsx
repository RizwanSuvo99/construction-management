import type { Metadata } from "next";
import { WagesPage } from "@/features/workforce/attendance-page";

export const metadata: Metadata = { title: "Wages" };

export default function Page() {
  return <WagesPage />;
}
