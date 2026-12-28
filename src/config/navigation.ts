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
    { label: "Dashboard", href: "/", module: "dashboard", icon: LayoutDashboard },
    { label: "Projects", href: "/projects", module: "projects", icon: Building2 },
  ],
  [
    {
      label: "Expenses",
      href: "/expenses",
      module: "expenses",
      icon: ReceiptText,
      children: [
        { label: "All expenses", href: "/expenses" },
        { label: "Categories", href: "/expenses/categories" },
      ],
    },
    {
      label: "Financial management",
      href: "/finance",
      module: "finance",
      icon: Landmark,
      children: [
        { label: "Overview", href: "/finance" },
        { label: "Investments", href: "/finance/investments" },
        { label: "Payments", href: "/finance/payments" },
        { label: "Ledger", href: "/finance/ledger" },
      ],
    },
  ],
  [
    {
      label: "Materials & inventory",
      href: "/materials",
      module: "materials",
      icon: Boxes,
      children: [
        { label: "Catalog", href: "/materials" },
        { label: "Project stock", href: "/materials/stock" },
        { label: "Purchases", href: "/materials/purchases" },
        { label: "Movements", href: "/materials/movements" },
      ],
    },
    { label: "Suppliers", href: "/suppliers", module: "suppliers", icon: Truck },
    {
      label: "Employees & workforce",
      href: "/workforce",
      module: "workforce",
      icon: HardHat,
      children: [
        { label: "People", href: "/workforce" },
        { label: "Attendance", href: "/workforce/attendance" },
        { label: "Wages", href: "/workforce/wages" },
      ],
    },
  ],
  [
    { label: "Documents", href: "/documents", module: "documents", icon: FileText },
    { label: "Reports & analytics", href: "/reports", module: "reports", icon: BarChart3 },
  ],
  [
    {
      label: "User management",
      href: "/users",
      module: "users",
      icon: UserCog,
      children: [
        { label: "Users", href: "/users" },
        { label: "Roles & permissions", href: "/users/roles" },
      ],
    },
    { label: "Settings", href: "/settings", module: "settings", icon: Settings },
  ],
];

export const NAV_ITEMS = NAV_GROUPS.flat();

export const MODULE_LABELS: Record<ModuleKey, string> = {
  dashboard: "Dashboard",
  projects: "Projects",
  expenses: "Expenses",
  finance: "Financial management",
  materials: "Materials & inventory",
  suppliers: "Suppliers",
  workforce: "Employees & workforce",
  documents: "Documents",
  reports: "Reports & analytics",
  users: "User management",
  settings: "Settings",
};
