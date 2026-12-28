"use client";

import { Building2, LayoutDashboard, Menu, Plus, ReceiptText } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useApp } from "@/hooks/use-app";
import { cn } from "@/lib/utils";
import type { ModuleKey } from "@/types";
import { Brand } from "./brand";
import { useQuickActions } from "./quick-actions";
import { t } from "@/i18n";
import { NavList } from "./sidebar";

const TABS: { label: string; href: string; module: ModuleKey; icon: typeof Menu }[] = [
  { label: t("Dashboard"), href: "/", module: "dashboard", icon: LayoutDashboard },
  { label: t("Projects"), href: "/projects", module: "projects", icon: Building2 },
  { label: t("Expenses"), href: "/expenses", module: "expenses", icon: ReceiptText },
];

const cell = "flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[0.6875rem] text-muted-foreground outline-none focus-visible:bg-accent";

/** Thumb-reach bar for phones and tablets: main places, a record button, and the full menu. */
export function MobileNav() {
  const path = usePathname();
  const { can } = useApp();
  const actions = useQuickActions();
  const [sheet, setSheet] = useState<"menu" | "record" | null>(null);
  const tabs = TABS.filter((tab) => can(tab.module, "view"));

  const link = (tab: (typeof TABS)[number]) => {
    const active = tab.href === "/" ? path === "/" : path.startsWith(tab.href);
    return (
      <Link key={tab.href} href={tab.href} aria-current={active ? "page" : undefined} className={cn(cell, active && "font-semibold text-primary")}>
        <tab.icon className="size-5" aria-hidden />
        {tab.label}
      </Link>
    );
  };

  return (
    <>
      <nav aria-label={t("Quick navigation")} data-print="hide" className="fixed inset-x-0 bottom-0 z-30 flex border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
        {tabs.slice(0, 2).map(link)}
        {actions.length > 0 && (
          <button type="button" onClick={() => setSheet("record")} className={cn(cell, "text-foreground")}>
            <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Plus className="size-5" aria-hidden />
            </span>
            {t("Record")}
          </button>
        )}
        {tabs.slice(2).map(link)}
        <button type="button" onClick={() => setSheet("menu")} className={cell}>
          <Menu className="size-5" aria-hidden />
          {t("Menu")}
        </button>
      </nav>

      <Sheet open={sheet === "menu"} onOpenChange={(open) => !open && setSheet(null)}>
        <SheetContent side="left" className="gap-0 bg-sidebar p-0 data-[side=left]:w-72">
          <SheetTitle className="sr-only">{t("Menu")}</SheetTitle>
          <SheetDescription className="sr-only">{t("All sections")}</SheetDescription>
          <div className="px-3 pt-3 pr-12 pb-4">
            <Brand onNavigate={() => setSheet(null)} />
          </div>
          <div className="flex-1 overflow-y-auto px-3 pb-6">
            <NavList onNavigate={() => setSheet(null)} />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={sheet === "record"} onOpenChange={(open) => !open && setSheet(null)}>
        <SheetContent side="bottom" className="gap-0 rounded-t-lg p-0 pb-[env(safe-area-inset-bottom)]">
          <SheetTitle className="px-4 pt-4 pb-2 text-base">{t("Record")}</SheetTitle>
          <SheetDescription className="sr-only">{t("Choose what to add")}</SheetDescription>
          <ul className="px-2 pb-3">
            {actions.map(({ label, icon: Icon, run }) => (
              <li key={label}>
                <button
                  type="button"
                  className="flex h-11 w-full items-center gap-3 rounded-md px-2 text-left outline-none focus-visible:bg-accent active:bg-accent"
                  onClick={() => {
                    setSheet(null);
                    run();
                  }}
                >
                  <Icon className="size-4.5 text-muted-foreground" aria-hidden /> {label}
                </button>
              </li>
            ))}
          </ul>
        </SheetContent>
      </Sheet>
    </>
  );
}
