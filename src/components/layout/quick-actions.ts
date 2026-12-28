import { Banknote, Building2, FileUp, HandCoins, type LucideIcon, PackageMinus, ReceiptText, TrendingUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useApp } from "@/hooks/use-app";
import { t } from "@/i18n";
import { openModal } from "@/store/modal-store";

export interface QuickAction {
  label: string;
  icon: LucideIcon;
  run: () => void;
}

/** The things people come here to record, limited to what their role allows. */
export function useQuickActions(): QuickAction[] {
  const { can } = useApp();
  const router = useRouter();
  const all: (QuickAction & { allowed: boolean })[] = [
    { label: t("Add expense"), icon: ReceiptText, allowed: can("expenses", "create"), run: () => openModal("expense", {}) },
    { label: t("Record payment"), icon: HandCoins, allowed: can("finance", "create"), run: () => openModal("payment", {}) },
    { label: t("Record investment"), icon: TrendingUp, allowed: can("finance", "create"), run: () => openModal("investment", {}) },
    { label: t("Record material use"), icon: PackageMinus, allowed: can("materials", "create"), run: () => openModal("stock", { type: "usage" }) },
    { label: t("Record wages"), icon: Banknote, allowed: can("workforce", "create") && can("expenses", "create"), run: () => openModal("wage", {}) },
    { label: t("Upload document"), icon: FileUp, allowed: can("documents", "create"), run: () => openModal("document", {}) },
    { label: t("Create project"), icon: Building2, allowed: can("projects", "create"), run: () => router.push("/projects/new") },
  ];
  return all.filter((action) => action.allowed);
}
