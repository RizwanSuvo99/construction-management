"use client";

import { ColumnChart, RankedBars, SERIES } from "@/components/charts/charts";
import { CategoryIcon } from "@/components/shared/category-icon";
import { useApp } from "@/hooks/use-app";
import { groupBy, type MonthTotal, share, sum, totalsByCategory, totalsByMonth } from "@/lib/books";
import { monthLabel } from "@/lib/dates";
import { countColumn, moneyColumn, shareColumn } from "./columns";
import { ReportView, useReportFilters } from "./report-view";

export function CategoryReport() {
  const { fmt } = useApp();
  const { scope, bar } = useReportFilters(["period", "project", "location", "supplier"]);
  const rows = totalsByCategory(scope.bills);
  const total = sum(rows, (row) => row.amount);
  type Row = (typeof rows)[number];
  return (
    <ReportView<Row>
      slug="category-expenses"
      filters={bar}
      chartTitle="Largest categories"
      chart={<RankedBars className="lg:grid-cols-2 lg:gap-x-10" items={rows.slice(0, 10).map((row) => ({ id: row.category.id, label: row.category.name, value: row.amount, display: fmt.compact(row.amount), icon: <CategoryIcon icon={row.category.icon} color={row.category.color} className="size-5" /> }))} />}
      rows={rows}
      rowId={(row) => row.category.id}
      rowHref={(row) => `/expenses/categories/${row.category.id}`}
      initialSort={{ id: "amount", desc: true }}
      columns={[
        { id: "category", header: "Category", value: (row) => row.category.name, cell: (row) => <span className="font-medium">{row.category.name}</span>, footer: () => "Total" },
        countColumn("bills", "Bills", (row) => row.bills),
        moneyColumn(fmt, "amount", "Expenses", (row) => row.amount, true),
        shareColumn("share", "Share", (row) => share(row.amount, total)),
        moneyColumn(fmt, "paid", "Paid", (row) => row.paid),
        moneyColumn(fmt, "due", "Outstanding", (row) => row.due),
      ]}
    />
  );
}

export function SupplierReport() {
  const { fmt } = useApp();
  const { scope, bar } = useReportFilters(["period", "project", "location", "category", "supplier"]);
  const rows = [...groupBy(scope.bills.filter((bill) => bill.supplierId), (bill) => bill.supplierId ?? "")].map(([id, bills]) => ({
    id,
    name: bills[0].payee,
    bills: bills.length,
    projects: new Set(bills.map((bill) => bill.projectId)).size,
    amount: sum(bills, (bill) => bill.amount),
    paid: sum(bills, (bill) => bill.paid),
    due: sum(bills, (bill) => bill.due),
  }));
  type Row = (typeof rows)[number];
  return (
    <ReportView<Row>
      slug="supplier-purchases"
      filters={bar}
      chartTitle="Purchases by supplier"
      chart={<RankedBars className="lg:grid-cols-2 lg:gap-x-10" items={[...rows].sort((a, b) => b.amount - a.amount).slice(0, 10).map((row) => ({ id: row.id, label: row.name, value: row.amount, display: fmt.compact(row.amount) }))} />}
      rows={rows}
      rowId={(row) => row.id}
      rowHref={(row) => `/suppliers/${row.id}`}
      initialSort={{ id: "amount", desc: true }}
      columns={[
        { id: "name", header: "Supplier", value: (row) => row.name, cell: (row) => <span className="font-medium">{row.name}</span>, footer: () => "Total" },
        countColumn("projects", "Projects", (row) => row.projects, false),
        countColumn("bills", "Bills", (row) => row.bills),
        moneyColumn(fmt, "amount", "Purchases", (row) => row.amount, true),
        moneyColumn(fmt, "paid", "Paid", (row) => row.paid),
        moneyColumn(fmt, "due", "Outstanding", (row) => row.due),
      ]}
    />
  );
}

export function MonthlyReport() {
  const { fmt } = useApp();
  const { scope, bar } = useReportFilters(["period", "project", "location"]);
  const rows = totalsByMonth(scope.bills, scope.investments, scope.payments);
  const highest = [...rows].sort((a, b) => b.spent - a.spent)[0];
  return (
    <ReportView<MonthTotal>
      slug="monthly-expenses"
      filters={bar}
      facts={
        highest && [
          { label: "Total expenses", value: fmt.compact(sum(rows, (row) => row.spent)) },
          { label: "Average per month", value: fmt.compact(sum(rows, (row) => row.spent) / rows.length) },
          { label: "Highest month", value: monthLabel(highest.month, true), note: fmt.compact(highest.spent) },
        ]
      }
      chartTitle="Investment, expenses and payments"
      chart={<ColumnChart label="Monthly investment, expenses and payments" data={rows.map((row) => ({ ...row, label: monthLabel(row.month) }))} series={[SERIES.invested, SERIES.spent, SERIES.paid]} height={260} />}
      rows={rows}
      rowId={(row) => row.month}
      initialSort={{ id: "month", desc: true }}
      columns={[
        { id: "month", header: "Month", value: (row) => row.month, cell: (row) => <span className="font-medium">{monthLabel(row.month, true)}</span>, footer: () => "Total" },
        moneyColumn(fmt, "invested", "Invested", (row) => row.invested),
        moneyColumn(fmt, "spent", "Expenses", (row) => row.spent, true),
        moneyColumn(fmt, "paid", "Paid", (row) => row.paid),
        moneyColumn(fmt, "net", "Cash change", (row) => row.invested - row.paid),
      ]}
    />
  );
}

export function YearlyReport() {
  const { fmt } = useApp();
  const { scope, bar } = useReportFilters(["project", "location"]);
  const years = [...groupBy(totalsByMonth(scope.bills, scope.investments, scope.payments), (row) => row.month.slice(0, 4))].map(([year, months]) => ({
    year,
    invested: sum(months, (row) => row.invested),
    spent: sum(months, (row) => row.spent),
    paid: sum(months, (row) => row.paid),
  }));
  const rows = years.map((row, index) => {
    const upTo = years.slice(0, index + 1);
    return { ...row, closing: sum(upTo, (item) => item.invested - item.paid), owed: sum(upTo, (item) => item.spent - item.paid) };
  });
  type Row = (typeof rows)[number];
  return (
    <ReportView<Row>
      slug="yearly-financials"
      filters={bar}
      chartTitle="Year by year"
      chart={<ColumnChart label="Yearly investment, expenses and payments" data={rows.map((row) => ({ ...row, label: row.year }))} series={[SERIES.invested, SERIES.spent, SERIES.paid]} height={240} />}
      rows={rows}
      rowId={(row) => row.year}
      initialSort={{ id: "year", desc: true }}
      columns={[
        { id: "year", header: "Year", value: (row) => row.year, cell: (row) => <span className="font-medium">{row.year}</span>, footer: () => "Total" },
        moneyColumn(fmt, "invested", "Invested", (row) => row.invested),
        moneyColumn(fmt, "spent", "Expenses", (row) => row.spent),
        moneyColumn(fmt, "paid", "Paid", (row) => row.paid),
        // Balances are positions at year end, so adding them up would mean nothing.
        { ...moneyColumn<Row>(fmt, "closing", "Closing cash", (row) => row.closing, true), footer: undefined },
        { ...moneyColumn<Row>(fmt, "owed", "Owed at year end", (row) => row.owed), footer: undefined },
      ]}
    />
  );
}
