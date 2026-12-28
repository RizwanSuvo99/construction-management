"use client";

import { HandCoins } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { type Column, DataTable, ExportButton } from "@/components/shared/data-table";
import { FilterBar, FilterSelect } from "@/components/shared/filter-bar";
import { PageHeader, Panel } from "@/components/shared/page";
import { BillStatusBadge, billStatusLabel } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PAYEE_TYPES } from "@/config/constants";
import { useApp } from "@/hooks/use-app";
import { matches, useFilters } from "@/hooks/use-filters";
import { useOptions } from "@/hooks/use-options";
import { type Bill, sum } from "@/lib/books";
import { daysFromToday } from "@/lib/dates";
import { plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import { openModal } from "@/store/modal-store";
import type { PayeeType, Payment } from "@/types";
import { t } from "@/i18n";
import { PaymentList } from "./payment-list";

export function dueLabel(dueDate?: string): string {
  if (!dueDate) return t("No due date");
  const days = daysFromToday(dueDate);
  if (days < 0) return t("{0} late", plural(-days, "day"));
  return days === 0 ? t("Due today") : t("In {0}", plural(days, "day"));
}

export const PayButton = ({ bill }: { bill: Bill }) => {
  const { can } = useApp();
  if (!bill.due || !can("finance", "create")) return null;
  return (
    <Button size="sm" variant="outline" onClick={() => openModal("payment", { billId: bill.id })}>
      {t("Pay")}
    </Button>
  );
};

export function DuesTable({ bills, hideProject, exportName = "payments-due" }: { bills: Bill[]; hideProject?: boolean; exportName?: string }) {
  const { fmt, can } = useApp();
  const options = useOptions();
  const { values, set, reset, active, changed } = useFilters({ search: "", project: "", status: "" });
  const columns = useMemo<Column<Bill>[]>(() => {
    const list: (Column<Bill> | false)[] = [
      { id: "payee", header: t("Payee"), value: (bill) => bill.payee, cell: (bill) => (<span className="block min-w-44"><Link href={`/expenses/${bill.id}`} className="font-medium underline-offset-3 hover:underline">{bill.payee}</Link><span className="block text-xs text-muted-foreground">{bill.title}</span></span>), footer: () => t("Total") },
      !hideProject && { id: "project", header: t("Project"), value: (bill) => bill.project.name },
      { id: "amount", header: t("Total"), align: "right", value: (bill) => bill.amount, cell: (bill) => fmt.money(bill.amount), footer: (rows) => fmt.money(sum(rows, (row) => row.amount)) },
      { id: "paid", header: t("Paid"), align: "right", value: (bill) => bill.paid, cell: (bill) => fmt.money(bill.paid), footer: (rows) => fmt.money(sum(rows, (row) => row.paid)) },
      { id: "due", header: t("Due"), align: "right", value: (bill) => bill.due, cell: (bill) => <span className="font-medium">{fmt.money(bill.due)}</span>, footer: (rows) => fmt.money(sum(rows, (row) => row.due)) },
      { id: "dueDate", header: t("Due by"), value: (bill) => (bill.due ? (bill.dueDate ?? "9999") : "9999-99"), cell: (bill) => (bill.due ? <span className="num whitespace-nowrap">{fmt.date(bill.dueDate)}<span className={cn("block text-xs text-muted-foreground", bill.overdue && "text-danger")}>{dueLabel(bill.dueDate)}</span></span> : <span className="text-muted-foreground">{t("Settled")}</span>) },
      { id: "status", header: t("Status"), value: (bill) => billStatusLabel(bill), cell: (bill) => <BillStatusBadge bill={bill} /> },
      { id: "actions", header: "", cell: (bill) => <PayButton bill={bill} /> },
    ];
    return list.filter((column) => column !== false);
  }, [fmt, hideProject]);
  const rows = bills.filter(
    (bill) =>
      matches(values.search, bill.payee, bill.title, bill.number, bill.project.name) &&
      (!values.project || bill.projectId === values.project) &&
      (!values.status || (values.status === "open" ? bill.due > 0 : values.status === "overdue" ? bill.overdue : bill.due === 0)),
  );
  return (
    <>
      <div className="border-b p-3">
        <FilterBar search={values.search} onSearch={(value) => set("search", value)} searchPlaceholder={t("Search payee or bill")} active={active} changed={changed} onReset={reset} actions={can("finance", "export") && <ExportButton filename={exportName} columns={columns} rows={rows} />}>
          {!hideProject && <FilterSelect label={t("Project")} value={values.project} onChange={(value) => set("project", value)} options={options.projects} />}
          <FilterSelect label={t("Status")} value={values.status} onChange={(value) => set("status", value)} options={[{ value: "open", label: t("Money owed") }, { value: "overdue", label: t("Overdue") }, { value: "settled", label: t("Settled") }]} />
        </FilterBar>
      </div>
      <DataTable
        rows={rows}
        columns={columns}
        rowId={(bill) => bill.id}
        rowHref={(bill) => `/expenses/${bill.id}`}
        initialSort={{ id: "dueDate", desc: false }}
        empty={{ title: t("No bills here"), description: t("Nothing matches the current filters.") }}
        mobile={(bill) => (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Link href={`/expenses/${bill.id}`} className="font-medium">
                {bill.payee}
              </Link>
              <p className="text-[0.8125rem] text-muted-foreground">{bill.title}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <BillStatusBadge bill={bill} />
                {bill.due > 0 && dueLabel(bill.dueDate)}
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <span className="num font-semibold">{fmt.money(bill.due || bill.amount)}</span>
              <PayButton bill={bill} />
            </div>
          </div>
        )}
      />
    </>
  );
}

function HistoryTable({ payments }: { payments: Payment[] }) {
  const [search, setSearch] = useState("");
  const { books } = useApp();
  const rows = useMemo(
    () =>
      payments.filter((payment) => {
        const bill = books.billById.get(payment.expenseId);
        return matches(search, payment.number, payment.reference, payment.method, bill?.title, bill?.payee, bill?.project.name);
      }),
    [payments, books, search],
  );
  return (
    <>
      <div className="border-b p-3">
        <FilterBar search={search} onSearch={setSearch} searchPlaceholder={t("Search payment history")} />
      </div>
      <PaymentList payments={rows} withBill />
    </>
  );
}

export function PaymentsPage() {
  const { books, db, can, fmt } = useApp();
  const [type, setType] = useState<PayeeType | "">("");
  const bills = books.bills.filter((bill) => !type || bill.payeeType === type);
  const ids = new Set(bills.map((bill) => bill.id));

  return (
    <>
      <PageHeader
        title={t("Payments")}
        description={t("What is owed to whom, and what has been paid.")}
        actions={
          can("finance", "create") && (
            <Button onClick={() => openModal("payment", {})}>
              <HandCoins />{" "}{t("Record payment")}
            </Button>
          )
        }
      />
      <div role="group" aria-label={t("Payee type")} className="mb-4 grid grid-cols-2 gap-px overflow-hidden rounded-md border bg-border md:grid-cols-4">
        {PAYEE_TYPES.map((payee) => {
          const group = books.bills.filter((bill) => bill.payeeType === payee.value);
          const selected = type === payee.value;
          return (
            <button
              key={payee.value}
              type="button"
              aria-pressed={selected}
              onClick={() => setType(selected ? "" : payee.value)}
              className={cn("bg-card px-4 py-3 text-left outline-none hover:bg-accent/45 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset", selected && "bg-accent shadow-[inset_0_-2px_0_var(--primary)]")}
            >
              <span className="block text-[0.8125rem] text-muted-foreground">{payee.plural}</span>
              <span className="mt-0.5 block text-lg leading-tight font-semibold">{t("{0} due", fmt.compact(sum(group, (bill) => bill.due)))}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {t("{0} paid of {1}", fmt.compact(sum(group, (bill) => bill.paid)), fmt.compact(sum(group, (bill) => bill.amount)))}
              </span>
            </button>
          );
        })}
      </div>
      <Tabs defaultValue="dues">
        <TabsList>
          <TabsTrigger value="dues">{t("Bills and dues")}</TabsTrigger>
          <TabsTrigger value="history">{t("Payment history")}</TabsTrigger>
        </TabsList>
        <TabsContent value="dues">
          <Panel flush>
            <DuesTable bills={bills} />
          </Panel>
        </TabsContent>
        <TabsContent value="history">
          <Panel flush>
            <HistoryTable payments={db.payments.filter((payment) => ids.has(payment.expenseId))} />
          </Panel>
        </TabsContent>
      </Tabs>
    </>
  );
}
