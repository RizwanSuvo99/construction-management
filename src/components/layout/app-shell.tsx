"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ConfirmHost } from "@/components/shared/confirm";
import { EmptyState } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MODULE_LABELS, NAV_ITEMS } from "@/config/navigation";
import { ModalHost } from "@/features/modal-host";
import { AppProvider, useApp } from "@/hooks/use-app";
import { restart } from "@/store/database-store";
import { useTabTitle } from "./breadcrumbs";
import { ViewingBanner } from "./view-as";
import { GlobalSearch } from "./global-search";
import { MobileNav } from "./mobile-nav";
import { Sidebar } from "./sidebar";
import { t } from "@/i18n";
import { useTranslation } from "@/i18n/use-translation";
import { Topbar } from "./topbar";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <AppProvider loading={<LoadingScreen />} failed={(message) => <FailedScreen message={message} />}>
      <TooltipProvider>
        <Frame>{children}</Frame>
        <ModalHost />
        <ConfirmHost />
        {/* High enough to leave the buttons at the bottom of forms free. */}
        <Toaster position="bottom-right" closeButton offset={{ bottom: 80 }} mobileOffset={{ bottom: 132 }} />
      </TooltipProvider>
    </AppProvider>
  );
}

const COLLAPSE_KEY = "nirman-ledger:sidebar";
const COLLAPSE_EVENT = "sidebar-toggle";

function useCollapsed() {
  const collapsed = useSyncExternalStore(
    (listener) => {
      window.addEventListener(COLLAPSE_EVENT, listener);
      return () => window.removeEventListener(COLLAPSE_EVENT, listener);
    },
    () => localStorage.getItem(COLLAPSE_KEY) === "collapsed",
    () => false,
  );
  const toggle = () => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? "open" : "collapsed");
    } catch {
      // Storage may be full; the sidebar then simply stays as it is.
    }
    window.dispatchEvent(new Event(COLLAPSE_EVENT));
  };
  return [collapsed, toggle] as const;
}

function Frame({ children }: { children: React.ReactNode }) {
  const [collapsed, toggle] = useCollapsed();
  const [searching, setSearching] = useState(false);
  useTabTitle();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearching(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="flex min-h-dvh">
      <a href="#content" className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        {t("Skip to content")}
      </a>
      <Sidebar collapsed={collapsed} onToggle={toggle} />
      <div className="flex min-w-0 flex-1 flex-col">
        <ViewingBanner />
        <Topbar onSearch={() => setSearching(true)} />
        <main id="content" tabIndex={-1} className="mx-auto w-full max-w-[1560px] flex-1 px-4 pt-5 pb-24 outline-none lg:px-6 lg:pb-10">
          <ModuleGate>{children}</ModuleGate>
        </main>
      </div>
      <MobileNav />
      <GlobalSearch open={searching} onOpenChange={setSearching} />
    </div>
  );
}

/** Keeps a role out of modules it cannot view, including by typing the address. */
function ModuleGate({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { can, role } = useApp();
  const item = NAV_ITEMS.find(({ href }) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`)));
  if (item && !can(item.module, "view")) {
    const fallback = NAV_ITEMS.find((entry) => can(entry.module, "view"));
    return (
      <div className="rounded-md border bg-card">
        <EmptyState
          title={t("The {0} role cannot open {1}", role?.name ?? t("current"), MODULE_LABELS[item.module])}
          description={t("A Super Admin can change this under User management.")}
          action={
            fallback && (
              <Button asChild variant="outline">
                <Link href={fallback.href}>{t("Go to {0}", fallback.label)}</Link>
              </Button>
            )
          }
        />
      </div>
    );
  }
  return children;
}

const OPENING = "Opening the books";

function LoadingScreen() {
  const translate = useTranslation();
  return (
    <div className="flex min-h-dvh" aria-busy="true">
      <span className="sr-only" role="status">
        {translate(OPENING)}
      </span>
      <div className="hidden w-60 border-r border-sidebar-border bg-sidebar lg:block" />
      <div className="flex-1">
        <div className="h-13 border-b" />
        <div className="grid gap-4 p-6">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-24" />
          <Skeleton className="h-72" />
        </div>
      </div>
    </div>
  );
}

function FailedScreen({ message }: { message: string }) {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <EmptyState title={t("The records could not be loaded")} description={message || t("Something went wrong. Try again.")} action={<Button onClick={() => void restart()}>{t("Try again")}</Button>} />
    </div>
  );
}
