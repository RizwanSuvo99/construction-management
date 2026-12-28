import type { Metadata } from "next";
import { StockPage } from "@/features/materials/stock";

export const metadata: Metadata = { title: "Project stock" };

export default function Page() {
  return <StockPage />;
}
