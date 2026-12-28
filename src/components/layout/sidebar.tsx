"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { NAV_GROUPS, type NavItem } from "@/config/navigation";
import { useApp } from "@/hooks/use-app";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";
import { Brand } from "./brand";

const isWithin = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

/** The child whose address is the longest match for the current path. */
const activeChild = (path: string, item: NavItem) =>
  item.children?.filter((child) => isWithin(path, child.href)).sort((a, b) => b.href.length - a.href.length)[0]?.href;

export function NavList({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const path = usePathname();
  const { can } = useApp();
  return (
    <nav aria-label={t("Main")} className="flex flex-col gap-3">
      {NAV_GROUPS.map((group) => {
        const items = group.filter((item) => can(item.module, "view"));
        if (!items.length) return null;
        return (
          <ul key={group[0].href} className="flex flex-col gap-0.5 border-t border-sidebar-border pt-3 first:border-t-0 first:pt-0">
            {items.map((item) => {
              const active = isWithin(path, item.href);
              const link = (
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-8 items-center gap-2.5 rounded-md px-2.5 outline-none hover:bg-sidebar-accent/70 focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                    active && "bg-sidebar-accent font-semibold text-sidebar-accent-foreground",
                    collapsed && "justify-center px-0",
                  )}
                >
                  <item.icon className={cn("size-4 shrink-0", active ? "text-sidebar-primary" : "text-muted-foreground")} aria-hidden />
                  <span className={cn("truncate", collapsed && "sr-only")}>{item.label}</span>
                </Link>
              );
              const current = activeChild(path, item);
              return (
                <li key={item.href}>
                  {collapsed ? (
                    <Tooltip>
                      <TooltipTrigger asChild>{link}</TooltipTrigger>
                      <TooltipContent side="right">{item.label}</TooltipContent>
                    </Tooltip>
                  ) : (
                    link
                  )}
                  {active && !collapsed && item.children && (
                    <ul className="mt-0.5 mb-1 ml-[1.125rem] border-l border-sidebar-border pl-3">
                      {item.children.map((child) => (
                        <li key={child.href}>
                          <Link
                            href={child.href}
                            onClick={onNavigate}
                            aria-current={child.href === current ? "page" : undefined}
                            className={cn("flex h-7 items-center rounded-md px-2 text-[0.8125rem] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring", child.href === current && "font-medium text-foreground")}
                          >
                            {child.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        );
      })}
    </nav>
  );
}

export function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <aside data-print="hide" className={cn("sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex", collapsed ? "w-15" : "w-60")}>
      <div className="px-3 pt-3 pb-4">
        <Brand collapsed={collapsed} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        <NavList collapsed={collapsed} />
      </div>
      <div className="border-t border-sidebar-border p-2">
        <button type="button" onClick={onToggle} aria-label={collapsed ? t("Expand sidebar") : t("Collapse sidebar")} className={cn("flex h-8 w-full items-center gap-2.5 rounded-md px-3 text-[0.8125rem] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring", collapsed && "justify-center px-0")}>
          <Icon className="size-4" aria-hidden />
          {!collapsed && t("Collapse")}
        </button>
      </div>
    </aside>
  );
}
