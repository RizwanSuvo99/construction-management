"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { MODULE_LABELS } from "@/config/navigation";
import { REPORTS } from "@/features/reports/catalog";
import { useApp } from "@/hooks/use-app";
import { cn } from "@/lib/utils";
import { isBangla, t } from "@/i18n";
import type { ModuleKey } from "@/types";

const LABELS: Record<string, string> = {
  new: t("New"),
  edit: t("Edit"),
  categories: t("Categories"),
  investments: t("Investments"),
  payments: t("Payments"),
  ledger: t("Ledger"),
  stock: t("Project stock"),
  purchases: t("Purchases"),
  movements: t("Movements"),
  attendance: t("Attendance"),
  wages: t("Wages"),
  roles: t("Roles & permissions"),
  notifications: t("Notifications"),
  activity: t("Activity log"),
  budget: t("Budget"),
  progress: t("Progress"),
  profile: t("Your profile"),
};

function useCrumbs(): { label: string; href: string }[] {
  const path = usePathname();
  const { books } = useApp();
  if (path === "/") return [{ label: t("Dashboard"), href: "/" }];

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

/** Page titles are sent in English; this puts the Bangla name on the browser tab. */
export function useTabTitle() {
  const crumbs = useCrumbs();
  const title = `${crumbs.at(-1)?.label} | Nirman Ledger`;
  useEffect(() => {
    if (!isBangla) return;
    const apply = () => {
      if (document.title !== title) document.title = title;
    };
    apply();
    // Next.js writes its own title a moment after each navigation.
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [title]);
}

export function Breadcrumbs() {
  const crumbs = useCrumbs();
  return (
    <nav aria-label={t("Breadcrumb")} className="min-w-0">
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
