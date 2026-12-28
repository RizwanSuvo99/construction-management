import type { Metadata } from "next";
import { PaymentsPage } from "@/features/finance/payments-page";

export const metadata: Metadata = { title: "Payments" };

export default function Page() {
  return <PaymentsPage />;
}
