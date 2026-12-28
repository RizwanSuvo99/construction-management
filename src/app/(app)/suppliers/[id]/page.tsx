import type { Metadata } from "next";
import { SupplierDetail } from "@/features/suppliers/suppliers-page";

export const metadata: Metadata = { title: "Supplier" };

export default function Page() {
  return <SupplierDetail />;
}
