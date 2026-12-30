"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { translateRecords } from "@/i18n/records";
import { roleCan } from "@/lib/access";
import { type Books, buildBooks } from "@/lib/books";
import { createFormatters, type Formatters } from "@/lib/format";
import { buildNotifications } from "@/lib/notifications";
import { catchUp, getServerState, getState, loadDatabase, subscribe } from "@/store/database-store";
import type { AppNotification, Database, ModuleKey, PermissionAction, Role, Settings, User } from "@/types";

interface App {
  /** Records the current user may see. The server leaves out the rest. */
  db: Database;
  books: Books;
  settings: Settings;
  user: User;
  role?: Role;
  can: (module: ModuleKey, action: PermissionAction) => boolean;
  fmt: Formatters;
  notifications: AppNotification[];
}

const AppContext = createContext<App | null>(null);

export function useApp(): App {
  const app = useContext(AppContext);
  if (!app) throw new Error("useApp must be used inside AppProvider");
  return app;
}

export function AppProvider({
  children,
  loading,
  failed,
}: {
  children: React.ReactNode;
  loading: React.ReactNode;
  failed: (message: string) => React.ReactNode;
}) {
  const state = useSyncExternalStore(subscribe, getState, getServerState);

  const router = useRouter();
  const path = usePathname();
  const signedOut = state.status === "signed-out";

  useEffect(() => {
    void loadDatabase();
    // Coming back to the page, and now and then while it stays open.
    const timer = setInterval(catchUp, 5 * 60_000);
    window.addEventListener("focus", catchUp);
    document.addEventListener("visibilitychange", catchUp);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", catchUp);
      document.removeEventListener("visibilitychange", catchUp);
    };
  }, []);

  useEffect(() => {
    if (signedOut) router.replace(path === "/" ? "/login" : `/login?next=${encodeURIComponent(path)}`);
  }, [signedOut, path, router]);

  const app = useMemo<App | null>(() => {
    if (state.status !== "ready") return null;
    const db = translateRecords(state.db);
    const { users, roles, settings } = db;
    const user = users.find((item) => item.id === settings.currentUserId) ?? users[0];
    const role = roles.find((item) => item.id === user.roleId);
    const books = buildBooks(db);
    const fmt = createFormatters(settings);
    return {
      db,
      books,
      settings,
      user,
      role,
      fmt,
      can: (module, action) => roleCan(role, module, action),
      notifications: buildNotifications(books, fmt),
    };
  }, [state]);

  if (state.status === "error") return failed(state.message);
  if (!app) return loading;
  return <AppContext.Provider value={app}>{children}</AppContext.Provider>;
}
