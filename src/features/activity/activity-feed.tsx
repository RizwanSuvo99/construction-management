"use client";

import { useApp } from "@/hooks/use-app";
import type { ActivityLog } from "@/types";

export function ActivityFeed({ entries, limit, showProject }: { entries: ActivityLog[]; limit: number; showProject?: boolean }) {
  const { books, fmt } = useApp();
  const recent = [...entries].sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
  if (!recent.length) return <p className="px-4 py-8 text-center text-muted-foreground">Nothing recorded yet.</p>;
  return (
    <ul className="divide-y">
      {recent.map((entry) => {
        const project = showProject && entry.projectId ? books.projects.get(entry.projectId)?.name : undefined;
        return (
          <li key={entry.id} className="px-4 py-2.5">
            <p>
              <span className="font-medium">{entry.record}</span>
              {project && project !== entry.record && <span className="text-muted-foreground"> at {project}</span>}
            </p>
            <p className="text-[0.8125rem]">{entry.description}</p>
            <p className="num mt-0.5 text-xs text-muted-foreground">
              {books.users.get(entry.userId)?.name ?? "Former user"}, {fmt.dateTime(entry.at)}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
