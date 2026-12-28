"use client";

import { AlarmClock, CalendarClock, HardHat, type LucideIcon, PackageX, ReceiptText, Wallet } from "lucide-react";
import Link from "next/link";
import { useApp } from "@/hooks/use-app";
import { cn } from "@/lib/utils";
import { settingsService } from "@/services";
import { t } from "@/i18n";
import type { AppNotification, NotificationKind } from "@/types";

export const NOTIFICATION_KINDS: Record<NotificationKind, { label: string; hint: string; icon: LucideIcon }> = {
  "payment-overdue": { label: t("Overdue payments"), hint: t("Bills past their due date with money still owed"), icon: AlarmClock },
  "payment-due": { label: t("Upcoming payments"), hint: t("Bills that fall due soon"), icon: ReceiptText },
  budget: { label: t("Budget alerts"), hint: t("Projects that have spent most of their budget"), icon: Wallet },
  "low-stock": { label: t("Low inventory"), hint: t("Materials at or below their reorder level"), icon: PackageX },
  deadline: { label: t("Project deadlines"), hint: t("Projects close to or past completion date"), icon: CalendarClock },
  progress: { label: t("Project updates"), hint: t("Site progress recorded in the last two weeks"), icon: HardHat },
};

const TONE = { danger: "text-danger", warning: "text-warning", info: "text-info" };

export function NotificationRow({ item, unread, onOpen }: { item: AppNotification; unread: boolean; onOpen?: () => void }) {
  const { fmt } = useApp();
  const Icon = NOTIFICATION_KINDS[item.kind].icon;
  return (
    <Link
      href={item.href}
      onClick={() => {
        if (unread) void settingsService.markRead([item.id]);
        onOpen?.();
      }}
      className="flex gap-3 px-4 py-2.5 outline-none hover:bg-accent/45 focus-visible:bg-accent"
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", TONE[item.severity])} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className={cn("block", unread && "font-medium")}>{item.title}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">
          {item.detail} <span className="whitespace-nowrap">({fmt.date(item.date)})</span>
        </span>
      </span>
      {unread && (
        <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary">
          <span className="sr-only">{t("Unread")}</span>
        </span>
      )}
    </Link>
  );
}

export function useUnread() {
  const { notifications, settings } = useApp();
  const read = new Set(settings.readNotificationIds);
  return { isUnread: (id: string) => !read.has(id), unread: notifications.filter((item) => !read.has(item.id)) };
}
