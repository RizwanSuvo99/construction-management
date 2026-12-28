"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MODULE_LABELS } from "@/config/navigation";
import { REPORTS } from "@/features/reports/catalog";
import { useApp } from "@/hooks/use-app";
import { cn } from "@/lib/utils";
import type { ModuleKey } from "@/types";

const LABELS: Record<string, string> = {
  new: "New",
  edit: "Edit",
  categories: "Categories",
  investments: "Investments",
  payments: "Payments",
  ledger: "Ledger",
  stock: "Project stock",
  purchases: "Purchases",
  movements: "Movements",
  attendance: "Attendance",
  wages: "Wages",
  roles: "Roles & permissions",
  notifications: "Notifications",
  activity: "Activity log",
  budget: "Budget",
  progress: "Progress",
};

function useCrumbs(): { label: string; href: string }[] {
  const path = usePathname();
  const { books } = useApp();
  if (path === "/") return [{ label: "Dashboard", href: "/" }];

  const nameOf = (segment: string, parent?: string) => {
    if (parent === "reports") return REPORTS.find((report) => report.slug === segment)?.title;
    return (
      books.projects.get(segment)?.name ??
      books.billById.get(segment)?.number ??
      books.categories.get(segment)?.name ??
      books.suppliers.get(segment)?.company ??
      books.materials.get(segment)?.name ??
      books.employees.get(segment)?.name
    );
  };
  const segments = path.split("/").filter(Boolean);
  return segments.map((segment, index) => ({
    label: decodeURIComponent(nameOf(segment, segments[index - 1]) ?? LABELS[segment] ?? MODULE_LABELS[segment as ModuleKey] ?? segment),
    href: `/${segments.slice(0, index + 1).join("/")}`,
  }));
}

export function Breadcrumbs() {
  const crumbs = useCrumbs();
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1 text-[0.8125rem]">
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1;
          return (
            <li key={crumb.href} className={cn("flex min-w-0 items-center gap-1", !last && "hidden md:flex")}>
              {index > 0 && <ChevronRight className="hidden size-3.5 shrink-0 text-muted-foreground md:block" aria-hidden />}
              {last ? (
                <span aria-current="page" className="truncate font-medium">
                  {crumb.label}
                </span>
              ) : (
                <Link href={crumb.href} className="truncate rounded-sm text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                  {crumb.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
