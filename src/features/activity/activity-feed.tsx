"use client";

import { useApp } from "@/hooks/use-app";
import { t } from "@/i18n";
import { tStored } from "@/i18n/stored";
import type { ActivityLog } from "@/types";

export function ActivityFeed({ entries, limit, showProject }: { entries: ActivityLog[]; limit: number; showProject?: boolean }) {
  const { books, fmt } = useApp();
  const recent = [...entries].sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
  if (!recent.length) return <p className="px-4 py-8 text-center text-muted-foreground">{t("Nothing recorded yet.")}</p>;
  return (
    <ul className="divide-y">
      {recent.map((entry) => {
        const project = showProject && entry.projectId ? books.projects.get(entry.projectId)?.name : undefined;
        return (
          <li key={entry.id} className="px-4 py-2.5">
            <p>
              <span className="font-medium">{t(entry.record)}</span>
              {project && project !== t(entry.record) && <span className="text-muted-foreground">{" "}{t("at {0}", project)}</span>}
            </p>
            <p className="text-[0.8125rem]">{tStored(entry.description)}</p>
            <p className="num mt-0.5 text-xs text-muted-foreground">
              {books.users.get(entry.userId)?.name ?? t("Former user")}, {fmt.dateTime(entry.at)}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
