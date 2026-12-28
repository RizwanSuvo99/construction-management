import {
  BarChart3,
  Boxes,
  FileText,
  HardHat,
  Landmark,
  LayoutDashboard,
  Building2,
  ReceiptText,
  Settings,
  Truck,
  UserCog,
  type LucideIcon,
} from "lucide-react";
import { t } from "@/i18n";
import type { ModuleKey } from "@/types";

export interface NavItem {
  label: string;
  href: string;
  module: ModuleKey;
  icon: LucideIcon;
  children?: { label: string; href: string }[];
}

/** Grouped by how the office works: run sites, handle money, manage supply, administer. */
export const NAV_GROUPS: NavItem[][] = [
  [
    { label: t("Dashboard"), href: "/", module: "dashboard", icon: LayoutDashboard },
    { label: t("Projects"), href: "/projects", module: "projects", icon: Building2 },
  ],
  [
    {
      label: t("Expenses"),
      href: "/expenses",
      module: "expenses",
      icon: ReceiptText,
      children: [
        { label: t("All expenses"), href: "/expenses" },
        { label: t("Categories"), href: "/expenses/categories" },
      ],
    },
    {
      label: t("Financial management"),
      href: "/finance",
      module: "finance",
      icon: Landmark,
      children: [
        { label: t("Overview"), href: "/finance" },
        { label: t("Investments"), href: "/finance/investments" },
        { label: t("Payments"), href: "/finance/payments" },
        { label: t("Ledger"), href: "/finance/ledger" },
      ],
    },
  ],
  [
    {
      label: t("Materials & inventory"),
      href: "/materials",
      module: "materials",
      icon: Boxes,
      children: [
        { label: t("Catalog"), href: "/materials" },
        { label: t("Project stock"), href: "/materials/stock" },
        { label: t("Purchases"), href: "/materials/purchases" },
        { label: t("Movements"), href: "/materials/movements" },
      ],
    },
    { label: t("Suppliers"), href: "/suppliers", module: "suppliers", icon: Truck },
    {
      label: t("Employees & workforce"),
      href: "/workforce",
      module: "workforce",
      icon: HardHat,
      children: [
        { label: t("People"), href: "/workforce" },
        { label: t("Attendance"), href: "/workforce/attendance" },
        { label: t("Wages"), href: "/workforce/wages" },
      ],
    },
  ],
  [
    { label: t("Documents"), href: "/documents", module: "documents", icon: FileText },
    { label: t("Reports & analytics"), href: "/reports", module: "reports", icon: BarChart3 },
  ],
  [
    {
      label: t("User management"),
      href: "/users",
      module: "users",
      icon: UserCog,
      children: [
        { label: t("Users"), href: "/users" },
        { label: t("Roles & permissions"), href: "/users/roles" },
      ],
    },
    { label: t("Settings"), href: "/settings", module: "settings", icon: Settings },
  ],
];

export const NAV_ITEMS = NAV_GROUPS.flat();

export const MODULE_LABELS: Record<ModuleKey, string> = {
  dashboard: t("Dashboard"),
  projects: t("Projects"),
  expenses: t("Expenses"),
  finance: t("Financial management"),
  materials: t("Materials & inventory"),
  suppliers: t("Suppliers"),
  workforce: t("Employees & workforce"),
  documents: t("Documents"),
  reports: t("Reports & analytics"),
  users: t("User management"),
  settings: t("Settings"),
};
