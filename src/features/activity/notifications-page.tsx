"use client";

import Link from "next/link";
import { useState } from "react";
import { NOTIFICATION_KINDS, NotificationRow, useUnread } from "@/components/shared/notification-row";
import { EmptyState, PageHeader, Panel } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { settingsService } from "@/services";
import type { NotificationKind } from "@/types";

export function NotificationsPage() {
  const { notifications, can } = useApp();
  const { unread, isUnread } = useUnread();
  const { pending, run } = useAction();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const shown = unreadOnly ? unread : notifications;
  const kinds = (Object.keys(NOTIFICATION_KINDS) as NotificationKind[]).filter((kind) => shown.some((item) => item.kind === kind));
  return (
    <>
      <PageHeader
        title="Notifications"
        description="Worked out from current bills, budgets, stock and dates. An alert goes away once its cause is dealt with."
        actions={
          <>
            {can("settings", "edit") && (
              <Button variant="ghost" asChild>
                <Link href="/settings?section=notifications">Preferences</Link>
              </Button>
            )}
            <Button variant="outline" aria-pressed={unreadOnly} onClick={() => setUnreadOnly(!unreadOnly)}>
              {unreadOnly ? "Show all" : `Unread only (${unread.length})`}
            </Button>
            <Button disabled={!unread.length || pending} onClick={() => void run(() => settingsService.markRead(unread.map((item) => item.id)), "All marked as read")}>
              Mark all read
            </Button>
          </>
        }
      />
      {kinds.length ? (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          {kinds.map((kind) => (
            <Panel key={kind} title={NOTIFICATION_KINDS[kind].label} description={NOTIFICATION_KINDS[kind].hint} flush>
              <ul className="divide-y">
                {shown
                  .filter((item) => item.kind === kind)
                  .map((item) => (
                    <li key={item.id}>
                      <NotificationRow item={item} unread={isUnread(item.id)} />
                    </li>
                  ))}
              </ul>
            </Panel>
          ))}
        </div>
      ) : (
        <Panel>
          <EmptyState title={unreadOnly ? "You have read everything" : "Nothing needs your attention"} />
        </Panel>
      )}
    </>
  );
}
