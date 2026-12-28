"use client";

import { HandCoins, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { CategoryIcon } from "@/components/shared/category-icon";
import { confirm } from "@/components/shared/confirm";
import { type Column, DataTable, ExportButton } from "@/components/shared/data-table";
import { FilterBar, FilterSelect, PeriodFilter, usePeriod } from "@/components/shared/filter-bar";
import { Panel } from "@/components/shared/page";
import { RowActions } from "@/components/shared/row-actions";
import { BillStatusBadge, billStatusLabel } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { useApp } from "@/hooks/use-app";
import { unitName } from "@/lib/format";
import { matches, useFilters } from "@/hooks/use-filters";
import { useOptions } from "@/hooks/use-options";
import { type Bill, inCategory, sum } from "@/lib/books";
import { inRange } from "@/lib/dates";
import { expenseService } from "@/services";
import { openModal } from "@/store/modal-store";
import { t } from "@/i18n";
import { VoucherLink } from "./voucher";

export function confirmDeleteExpense(bill: Bill, onDone?: () => void) {
  confirm({
    title: t("Delete {0}?", bill.number),
    description: bill.materialId ? t("“{0}” will be removed along with its payments and the stock it brought in. This cannot be undone.", bill.title) : t("“{0}” will be removed along with its payments. This cannot be undone.", bill.title),
    confirmLabel: t("Delete expense"),
    success: t("Expense deleted"),
    action: () => expenseService.remove(bill.id),
    onDone,
  });
}

export function BillActions({ bill }: { bill: Bill }) {
  const { can } = useApp();
  return (
    <RowActions
      label={bill.number}
      actions={[
        { label: t("Record payment"), icon: HandCoins, onSelect: () => openModal("payment", { billId: bill.id }), hidden: bill.due === 0 || !can("finance", "create") },
        { label: t("Edit"), icon: Pencil, onSelect: () => openModal("expense", { expense: bill }), hidden: !can("expenses", "edit") },
        { label: t("Delete"), icon: Trash2, destructive: true, onSelect: () => confirmDeleteExpense(bill), hidden: !can("expenses", "delete") },
      ]}
    />
  );
}

type Hideable = "project" | "category" | "supplier";

/** Columns shared by every bill list. `detailed` adds the amounts a category page needs. */
export function useBillColumns({ hide = [], detailed }: { hide?: Hideable[]; detailed?: boolean } = {}): Column<Bill>[] {
  const { fmt } = useApp();
  const hidden = hide.join();
  return useMemo(() => {
    const omit = new Set(hidden.split(","));
    const columns: (Column<Bill> | false)[] = [
      {
        id: "title",
        header: t("Expense"),
        value: (bill) => bill.title,
        cell: (bill) => (
          <span className="block min-w-44">
            <Link href={`/expenses/${bill.id}`} className="font-medium underline-offset-3 hover:underline">
              {bill.title}
            </Link>
            <span className="num block text-xs text-muted-foreground">{bill.number}</span>
          </span>
        ),
        footer: () => t("Total"),
      },
      !omit.has("project") && { id: "project", header: t("Project"), value: (bill) => bill.project.name, cell: (bill) => <span className="block min-w-32">{bill.project.name}</span> },
      !omit.has("category") && {
        id: "category",
        header: t("Category"),
        value: (bill) => bill.category.name,
        cell: (bill) => (
          <span className="flex items-center gap-2 whitespace-nowrap">
            <CategoryIcon icon={bill.category.icon} color={bill.category.color} className="size-5" />
            {bill.category.name}
          </span>
        ),
      },
      !omit.has("supplier") && { id: "supplier", header: t("Supplier or payee"), value: (bill) => bill.payee, cell: (bill) => <span className="block min-w-32">{bill.payee}</span> },
      { id: "quantity", header: t("Quantity"), align: "right", value: (bill) => bill.quantity, cell: (bill) => `${fmt.number(bill.quantity)} ${unitName(bill.unit)}` },
      { id: "unitPrice", header: t("Unit price"), align: "right", value: (bill) => bill.unitPrice, cell: (bill) => fmt.money(bill.unitPrice) },
      { id: "amount", header: t("Total"), align: "right", value: (bill) => bill.amount, cell: (bill) => <span className="font-medium">{fmt.money(bill.amount)}</span>, footer: (rows) => fmt.money(sum(rows, (row) => row.amount)) },
      { id: "paid", header: t("Paid"), align: "right", hidden: !detailed, value: (bill) => bill.paid, cell: (bill) => fmt.money(bill.paid), footer: (rows) => fmt.money(sum(rows, (row) => row.paid)) },
      { id: "due", header: t("Due"), align: "right", hidden: !detailed, value: (bill) => bill.due, cell: (bill) => fmt.money(bill.due), footer: (rows) => fmt.money(sum(rows, (row) => row.due)) },
      { id: "date", header: t("Date"), value: (bill) => bill.date, cell: (bill) => <span className="num whitespace-nowrap">{fmt.date(bill.date)}</span> },
      { id: "dueDate", header: t("Due by"), hidden: true, value: (bill) => bill.dueDate ?? "", cell: (bill) => <span className="num whitespace-nowrap">{bill.dueDate ? fmt.date(bill.dueDate) : ""}</span> },
      { id: "status", header: t("Payment"), value: (bill) => billStatusLabel(bill), cell: (bill) => <BillStatusBadge bill={bill} /> },
      { id: "voucherNumber", header: t("Voucher no."), hidden: !detailed, value: (bill) => bill.voucherNumber, cell: (bill) => <span className="num whitespace-nowrap">{bill.voucherNumber}</span> },
      { id: "voucher", header: t("Voucher"), cell: (bill) => <VoucherLink bill={bill} compact /> },
      { id: "actions", header: "", cell: (bill) => <BillActions bill={bill} /> },
    ];
    return columns.filter((column) => column !== false);
  }, [fmt, hidden, detailed]);
}

export function BillCard({ bill, showProject = true }: { bill: Bill; showProject?: boolean }) {
  const { fmt } = useApp();
  return (
    <div className="flex items-start gap-3">
      <CategoryIcon icon={bill.category.icon} color={bill.category.color} className="mt-0.5 size-8" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <Link href={`/expenses/${bill.id}`} className="min-w-0 font-medium">
            {bill.title}
          </Link>
          <span className="num shrink-0 font-semibold">{fmt.money(bill.amount)}</span>
        </div>
        <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">
          {bill.payee}
          {showProject && <span className="block">{bill.project.name}</span>}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <BillStatusBadge bill={bill} />
          <span className="num">{fmt.date(bill.date)}</span>
          {bill.due > 0 && <span className="num">{t("{0} due", fmt.money(bill.due))}</span>}
        </div>
      </div>
      <BillActions bill={bill} />
    </div>
  );
}

const PAYMENT_FILTERS = [
  { value: "paid", label: t("Paid") },
  { value: "partial", label: t("Part paid") },
  { value: "unpaid", label: t("Unpaid") },
  { value: "overdue", label: t("Overdue") },
];

/** Filterable list of bills. Pass the bills it should cover; hide filters that are already fixed. */
export function ExpenseTable({ bills, hide = [], detailed, exportName, addProps }: { bills: Bill[]; hide?: Hideable[]; detailed?: boolean; exportName: string; addProps?: { projectId?: string; categoryId?: string; supplierId?: string } }) {
  const { can } = useApp();
  const options = useOptions();
  const columns = useBillColumns({ hide, detailed });
  const { values, set, reset, active, changed } = useFilters({ search: "", project: "", category: "", supplier: "", status: "" });
  const period = usePeriod("all");

  const rows = bills.filter(
    (bill) =>
      matches(values.search, bill.title, bill.number, bill.voucherNumber, bill.payee, bill.itemName, bill.category.name, bill.project.name) &&
      (!values.project || bill.projectId === values.project) &&
      (!values.category || inCategory(bill, values.category)) &&
      (!values.supplier || bill.supplierId === values.supplier) &&
      (!values.status || (values.status === "overdue" ? bill.overdue : bill.status === values.status)) &&
      inRange(bill.date, period.range),
  );

  return (
    <Panel flush>
      <div className="border-b p-3">
        <FilterBar
          search={values.search}
          onSearch={(value) => set("search", value)}
          searchPlaceholder={t("Search expenses")}
          active={active + (period.changed ? 1 : 0)}
          changed={changed || period.changed}
          onReset={() => {
            reset();
            period.reset();
          }}
          actions={can("expenses", "export") && <ExportButton filename={exportName} columns={columns} rows={rows} />}
        >
          {!hide.includes("project") && <FilterSelect label={t("Project")} value={values.project} onChange={(value) => set("project", value)} options={options.projects} />}
          {!hide.includes("category") && <FilterSelect label={t("Category")} value={values.category} onChange={(value) => set("category", value)} options={options.categories} />}
          {!hide.includes("supplier") && <FilterSelect label={t("Supplier")} value={values.supplier} onChange={(value) => set("supplier", value)} options={options.suppliers} />}
          <FilterSelect label={t("Payment")} value={values.status} onChange={(value) => set("status", value)} options={PAYMENT_FILTERS} className="md:w-36" />
          <PeriodFilter state={period.state} onChange={period.setState} />
        </FilterBar>
      </div>
      <DataTable
        rows={rows}
        columns={columns}
        rowId={(bill) => bill.id}
        rowHref={(bill) => `/expenses/${bill.id}`}
        initialSort={{ id: "date", desc: true }}
        columnMenu
        mobile={(bill) => <BillCard bill={bill} showProject={!hide.includes("project")} />}
        empty={
          bills.length
            ? { title: t("No expenses match these filters"), description: t("Clear a filter or widen the dates.") }
            : { title: t("No expenses yet"), description: t("Bills you add appear here."), action: can("expenses", "create") && <AddExpenseButton {...addProps} /> }
        }
      />
    </Panel>
  );
}

export function AddExpenseButton(props: { projectId?: string; categoryId?: string; supplierId?: string; label?: string }) {
  const { can } = useApp();
  if (!can("expenses", "create")) return null;
  const { label = t("Add expense"), ...start } = props;
  return (
    <Button onClick={() => openModal("expense", start)}>
      <Plus /> {label}
    </Button>
  );
}
