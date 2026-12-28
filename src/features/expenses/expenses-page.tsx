"use client";

import Link from "next/link";
import { FigureStrip, PageHeader } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { useApp } from "@/hooks/use-app";
import { type Bill, sum } from "@/lib/books";
import { plural } from "@/lib/format";
import { t } from "@/i18n";
import { AddExpenseButton, ExpenseTable } from "./expense-table";

export function BillSummary({ bills }: { bills: Bill[] }) {
  const { fmt } = useApp();
  const overdue = bills.filter((bill) => bill.overdue);
  return (
    <FigureStrip
      className="mb-4"
      items={[
        { label: t("Total expenses"), value: fmt.compact(sum(bills, (bill) => bill.amount)), note: plural(bills.length, "bill") },
        { label: t("Paid"), value: fmt.compact(sum(bills, (bill) => bill.paid)) },
        { label: t("Outstanding"), value: fmt.compact(sum(bills, (bill) => bill.due)), note: plural(bills.filter((bill) => bill.due > 0).length, "open bill") },
        { label: t("Overdue"), value: fmt.compact(sum(overdue, (bill) => bill.due)), note: plural(overdue.length, "bill"), tone: overdue.length ? "danger" : undefined },
      ]}
    />
  );
}

export function ExpensesPage() {
  const { books } = useApp();
  return (
    <>
      <PageHeader
        title={t("Expenses")}
        description={t("Every bill across all projects, paid or not.")}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/expenses/categories">{t("Browse by category")}</Link>
            </Button>
            <AddExpenseButton />
          </>
        }
      />
      <BillSummary bills={books.bills} />
      <ExpenseTable bills={books.bills} exportName="expenses" />
    </>
  );
}
