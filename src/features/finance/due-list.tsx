"use client";

import Link from "next/link";
import { useApp } from "@/hooks/use-app";
import type { Bill } from "@/lib/books";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";
import { dueLabel } from "./payments-page";

/** Compact list of open bills, soonest due first. */
export function DueList({ bills, showProject = true }: { bills: Bill[]; showProject?: boolean }) {
  const { fmt } = useApp();
  if (!bills.length) return <p className="px-4 py-8 text-center text-muted-foreground">{t("No bills are waiting for payment.")}</p>;
  return (
    <ul className="divide-y">
      {bills.map((bill) => (
        <li key={bill.id}>
          <Link href={`/expenses/${bill.id}`} className="flex items-start justify-between gap-3 px-4 py-2.5 outline-none hover:bg-accent/45 focus-visible:bg-accent">
            <span className="min-w-0">
              <span className="block truncate font-medium">{bill.payee}</span>
              <span className="block truncate text-xs text-muted-foreground">{showProject ? bill.project.name : bill.title}</span>
            </span>
            <span className="num shrink-0 text-right">
              <span className="block font-medium">{fmt.money(bill.due)}</span>
              <span className={cn("block text-xs text-muted-foreground", bill.overdue && "font-medium text-danger")}>{dueLabel(bill.dueDate)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
