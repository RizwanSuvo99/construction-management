import type { Metadata } from "next";
import { PeoplePage } from "@/features/workforce/people-page";

export const metadata: Metadata = { title: "Employees & workforce" };

export default function Page() {
  return <PeoplePage />;
}
