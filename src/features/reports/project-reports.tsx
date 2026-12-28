"use client";

import { differenceInCalendarDays, parseISO } from "date-fns";
import { RankedBars, RowChart, SERIES } from "@/components/charts/charts";
import { BudgetMeter, StageStrip } from "@/components/shared/meters";
import { BillStatusBadge, billStatusLabel, ProjectStatusBadge, projectStatusLabel } from "@/components/shared/status";
import { dueLabel } from "@/features/finance/payments-page";
import { useApp } from "@/hooks/use-app";
import { type Bill, groupBy, type ProjectFigures, share, sum } from "@/lib/books";
import { daysFromToday, today } from "@/lib/dates";
import { percent, plural } from "@/lib/format";
import { countColumn, moneyColumn, shareColumn } from "./columns";
import { t } from "@/i18n";
import { ReportView, useReportFilters } from "./report-view";

const Name = ({ children }: { children: React.ReactNode }) => <span className="font-medium">{children}</span>;

export function ProjectReport() {
  const { fmt } = useApp();
  const { scope, bar } = useReportFilters(["period", "project", "location", "category", "supplier"]);
  const total = sum(scope.bills, (bill) => bill.amount);
  const rows = [...groupBy(scope.bills, (bill) => bill.projectId)].map(([id, bills]) => ({
    id,
    project: bills[0].project,
    bills: bills.length,
    spent: sum(bills, (bill) => bill.amount),
    paid: sum(bills, (bill) => bill.paid),
    due: sum(bills, (bill) => bill.due),
  }));
  type Row = (typeof rows)[number];
  return (
    <ReportView<Row>
      slug="project-expenses"
      filters={bar}
      chartTitle={t("Expenses and payments by project")}
      chart={<RowChart label={t("Expenses and payments by project")} series={[SERIES.spent, SERIES.paid]} data={[...rows].sort((a, b) => b.spent - a.spent).map((row) => ({ label: t(row.project.location.district), name: row.project.name, spent: row.spent, paid: row.paid }))} />}
      rows={rows}
      rowId={(row) => row.id}
      rowHref={(row) => `/projects/${row.id}/expenses`}
      initialSort={{ id: "spent", desc: true }}
      columns={[
        { id: "project", header: t("Project"), value: (row) => row.project.name, cell: (row) => <Name>{row.project.name}</Name>, footer: () => t("Total") },
        { id: "district", header: t("District"), value: (row) => row.project.location.district },
        countColumn("bills", t("Bills"), (row) => row.bills),
        moneyColumn(fmt, "spent", t("Expenses"), (row) => row.spent, true),
        shareColumn("share", t("Share"), (row) => share(row.spent, total)),
        moneyColumn(fmt, "paid", t("Paid"), (row) => row.paid),
        moneyColumn(fmt, "due", t("Outstanding"), (row) => row.due),
      ]}
    />
  );
}

export function LocationReport() {
  const { fmt } = useApp();
  const { scope, bar } = useReportFilters(["period", "project", "location"]);
  const rows = [...groupBy(scope.projects, (row) => row.project.location.district)].map(([district, projects]) => {
    const ids = new Set(projects.map((row) => row.project.id));
    const investments = scope.investments.filter((item) => ids.has(item.projectId));
    const land = sum(investments, (item) => (item.purpose === "land" ? item.amount : 0));
    const invested = sum(investments, (item) => item.amount);
    return { district, division: projects[0].project.location.division, projects: projects.length, land, construction: invested - land, invested, spent: sum(scope.bills, (bill) => (ids.has(bill.projectId) ? bill.amount : 0)) };
  });
  type Row = (typeof rows)[number];
  return (
    <ReportView<Row>
      slug="location-investment"
      filters={bar}
      chartTitle={t("Investment and expenses by district")}
      chart={<RowChart label={t("Investment and expenses by district")} series={[SERIES.invested, SERIES.spent]} data={[...rows].sort((a, b) => b.invested - a.invested).map((row) => ({ label: t(row.district), name: `${row.district}, ${row.division}`, invested: row.invested, spent: row.spent }))} />}
      rows={rows}
      rowId={(row) => row.district}
      initialSort={{ id: "invested", desc: true }}
      columns={[
        { id: "district", header: t("District"), value: (row) => row.district, cell: (row) => <Name>{t(row.district)}</Name>, footer: () => t("Total") },
        { id: "division", header: t("Division"), value: (row) => row.division },
        countColumn("projects", t("Projects"), (row) => row.projects),
        moneyColumn(fmt, "land", t("For land"), (row) => row.land),
        moneyColumn(fmt, "construction", t("For construction"), (row) => row.construction),
        moneyColumn(fmt, "invested", t("Total invested"), (row) => row.invested, true),
        moneyColumn(fmt, "spent", t("Expenses"), (row) => row.spent),
      ]}
    />
  );
}

export function BudgetReport() {
  const { fmt } = useApp();
  const { scope, bar } = useReportFilters(["project", "location"]);
  return (
    <ReportView<ProjectFigures>
      slug="budget-vs-actual"
      filters={bar}
      chartTitle={t("Budget and expenses to date")}
      chart={<RowChart label={t("Budget and expenses by project")} series={[SERIES.budget, SERIES.spent]} data={[...scope.projects].sort((a, b) => b.budget - a.budget).map((row) => ({ label: t(row.project.location.district), name: row.project.name, budget: row.budget, spent: row.spent }))} />}
      rows={scope.projects}
      rowId={(row) => row.project.id}
      rowHref={(row) => `/projects/${row.project.id}/budget`}
      initialSort={{ id: "used", desc: true }}
      columns={[
        { id: "project", header: t("Project"), value: (row) => row.project.name, cell: (row) => <Name>{row.project.name}</Name>, footer: () => t("Total") },
        moneyColumn(fmt, "budget", t("Budget"), (row) => row.budget),
        moneyColumn(fmt, "spent", t("Actual"), (row) => row.spent, true),
        moneyColumn(fmt, "variance", t("Variance"), (row) => row.remaining),
        { id: "used", header: t("Budget used"), value: (row) => Math.round(row.used), cell: (row) => (<span className="flex min-w-36 items-center gap-2"><BudgetMeter used={row.used} progress={row.progress} /><span className="num w-9 text-right">{percent(row.used)}</span></span>) },
        shareColumn("progress", t("Work done"), (row) => row.progress),
      ]}
    />
  );
}

const AGES = [
  { label: t("Over 30 days late"), test: (days: number) => days < -30 },
  { label: t("1 to 30 days late"), test: (days: number) => days < 0 && days >= -30 },
  { label: t("Due within 14 days"), test: (days: number) => days >= 0 && days <= 14 },
  { label: t("Due later"), test: (days: number) => days > 14 },
];

export function OutstandingReport() {
  const { fmt } = useApp();
  const { scope, bar } = useReportFilters(["project", "location", "category", "supplier"]);
  const rows = scope.bills.filter((bill) => bill.due > 0);
  return (
    <ReportView<Bill>
      slug="outstanding-payments"
      filters={bar}
      facts={AGES.map(({ label, test }, index) => {
        const group = rows.filter((bill) => (bill.dueDate ? test(daysFromToday(bill.dueDate)) : index === AGES.length - 1));
        return { label, value: fmt.compact(sum(group, (bill) => bill.due)), note: plural(group.length, "bill"), tone: index < 2 && group.length ? "danger" : undefined };
      })}
      rows={rows}
      rowId={(bill) => bill.id}
      rowHref={(bill) => `/expenses/${bill.id}`}
      initialSort={{ id: "dueDate", desc: false }}
      columns={[
        { id: "payee", header: t("Payee"), value: (bill) => bill.payee, cell: (bill) => <Name>{bill.payee}</Name>, footer: () => t("Total") },
        { id: "title", header: t("Bill"), value: (bill) => bill.title },
        { id: "project", header: t("Project"), value: (bill) => bill.project.name },
        moneyColumn(fmt, "amount", t("Total"), (bill) => bill.amount),
        moneyColumn(fmt, "paid", t("Paid"), (bill) => bill.paid),
        moneyColumn(fmt, "due", t("Due"), (bill) => bill.due, true),
        { id: "dueDate", header: t("Due by"), value: (bill) => bill.dueDate ?? "", cell: (bill) => (<span className="num whitespace-nowrap">{fmt.date(bill.dueDate)}<span className={bill.overdue ? "block text-xs text-danger" : "block text-xs text-muted-foreground"}>{dueLabel(bill.dueDate)}</span></span>) },
        { id: "status", header: t("Status"), value: (bill) => billStatusLabel(bill), cell: (bill) => <BillStatusBadge bill={bill} /> },
      ]}
    />
  );
}

export function MaterialReport() {
  const { books, fmt } = useApp();
  const { scope, bar } = useReportFilters(["period", "project", "location", "supplier"]);
  const rows = [...groupBy(scope.bills.filter((bill) => bill.materialId), (bill) => bill.materialId ?? "")].map(([id, bills]) => {
    const quantity = sum(bills, (bill) => bill.quantity);
    const value = sum(bills, (bill) => bill.amount);
    const prices = bills.map((bill) => bill.unitPrice);
    return { id, name: books.materials.get(id)?.name ?? t("Deleted material"), unit: books.materials.get(id)?.unit ?? "", bills: bills.length, quantity, value, average: value / quantity, low: Math.min(...prices), high: Math.max(...prices) };
  });
  type Row = (typeof rows)[number];
  return (
    <ReportView<Row>
      slug="material-purchases"
      filters={bar}
      chartTitle={t("Purchase value by material")}
      chart={<RankedBars className="lg:grid-cols-2 lg:gap-x-10" items={[...rows].sort((a, b) => b.value - a.value).map((row) => ({ id: row.id, label: row.name, value: row.value, display: fmt.compact(row.value) }))} />}
      rows={rows}
      rowId={(row) => row.id}
      rowHref={(row) => `/materials/${row.id}`}
      initialSort={{ id: "value", desc: true }}
      columns={[
        { id: "name", header: t("Material"), value: (row) => row.name, cell: (row) => <Name>{row.name}</Name>, footer: () => t("Total") },
        { id: "unit", header: t("Unit"), value: (row) => row.unit },
        countColumn("bills", t("Purchases"), (row) => row.bills),
        { id: "quantity", header: t("Quantity"), align: "right", value: (row) => row.quantity, cell: (row) => fmt.number(row.quantity) },
        { ...moneyColumn<Row>(fmt, "average", t("Average price"), (row) => Math.round(row.average * 100) / 100), footer: undefined },
        { id: "range", header: t("Price range"), align: "right", value: (row) => t("{0} to {1}", row.low, row.high), cell: (row) => (row.low === row.high ? fmt.money(row.low) : t("{0} to {1}", fmt.money(row.low), fmt.money(row.high))) },
        moneyColumn(fmt, "value", t("Purchase value"), (row) => row.value, true),
      ]}
    />
  );
}

/** Share of the planned duration that has passed. */
function timeUsed({ project }: ProjectFigures): number {
  const planned = differenceInCalendarDays(parseISO(project.expectedEndDate), parseISO(project.startDate));
  const passed = differenceInCalendarDays(parseISO(project.actualEndDate ?? today()), parseISO(project.startDate));
  return Math.max(0, share(passed, planned));
}

export function ProgressReport() {
  const { fmt } = useApp();
  const { scope, bar } = useReportFilters(["project", "location"]);
  return (
    <ReportView<ProjectFigures>
      slug="project-progress"
      filters={bar}
      rows={scope.projects}
      rowId={(row) => row.project.id}
      rowHref={(row) => `/projects/${row.project.id}/progress`}
      initialSort={{ id: "progress", desc: true }}
      columns={[
        { id: "project", header: t("Project"), value: (row) => row.project.name, cell: (row) => <Name>{row.project.name}</Name> },
        { id: "status", header: t("Status"), value: (row) => projectStatusLabel(row.project.status), cell: (row) => <ProjectStatusBadge status={row.project.status} /> },
        { id: "progress", header: t("Work done"), value: (row) => Math.round(row.progress), cell: (row) => (<span className="flex min-w-44 items-center gap-2"><StageStrip stages={row.stages} /><span className="num w-9 text-right">{percent(row.progress)}</span></span>) },
        { id: "stage", header: t("Current stage"), value: (row) => row.stages.find((stage) => stage.percent < 100)?.name ?? t("Complete") },
        shareColumn("time", t("Time used"), timeUsed),
        shareColumn("used", t("Budget used"), (row) => row.used),
        { id: "end", header: t("Expected completion"), value: (row) => row.project.expectedEndDate, cell: (row) => <span className="num whitespace-nowrap">{fmt.date(row.project.expectedEndDate)}</span> },
        { id: "actual", header: t("Actual completion"), value: (row) => row.project.actualEndDate ?? "", cell: (row) => <span className="num whitespace-nowrap">{row.project.actualEndDate ? fmt.date(row.project.actualEndDate) : ""}</span> },
      ]}
    />
  );
}
