import type { Metadata } from "next";
import { PersonDetail } from "@/features/workforce/people-page";

export const metadata: Metadata = { title: "Employee" };

export default function Page() {
  return <PersonDetail />;
}
