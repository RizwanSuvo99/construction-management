"use client";

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { translateRecords } from "@/i18n/records";
import { roleCan, scopeDatabase } from "@/lib/access";
import { type Books, buildBooks } from "@/lib/books";
import { createFormatters, type Formatters } from "@/lib/format";
import { buildNotifications } from "@/lib/notifications";
import { getServerState, getState, loadDatabase, subscribe } from "@/store/database-store";
import type { AppNotification, Database, ModuleKey, PermissionAction, Role, Settings, User } from "@/types";

interface App {
  /** Records the current user may see. */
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
  failed: React.ReactNode;
}) {
  const state = useSyncExternalStore(subscribe, getState, getServerState);

  useEffect(() => {
    void loadDatabase();
  }, []);

  const app = useMemo<App | null>(() => {
    if (state.status !== "ready") return null;
    const translated = translateRecords(state.db);
    const { users, roles, settings } = translated;
    const user = users.find((item) => item.id === settings.currentUserId) ?? users[0];
    const role = roles.find((item) => item.id === user.roleId);
    const db = scopeDatabase(translated, user);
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

  if (state.status === "error") return failed;
  if (!app) return loading;
  return <AppContext.Provider value={app}>{children}</AppContext.Provider>;
}
