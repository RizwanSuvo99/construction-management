import type { Metadata } from "next";
import { RolesPage } from "@/features/users/users-page";

export const metadata: Metadata = { title: "Roles & permissions" };

export default function Page() {
  return <RolesPage />;
}
