"use client";

import Link from "next/link";
import { useMemo } from "react";
import { SERIES, TrendChart } from "@/components/charts/charts";
import { type Column, DataTable } from "@/components/shared/data-table";
import { FigureStrip, PageHeader, Panel } from "@/components/shared/page";
import { LAND_CATEGORY_IDS } from "@/config/constants";
import { useApp } from "@/hooks/use-app";
import { type ProjectFigures, sum, totalFigures, totalsByMonth, upcomingBills } from "@/lib/books";
import { monthLabel } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { AddInvestmentButton } from "./investments";
import { t } from "@/i18n";
import { DueList } from "./due-list";

export function FinanceOverview() {
  const { db, books, fmt } = useApp();
  const figures = useMemo(() => [...books.figures.values()], [books]);
  const totals = totalFigures(figures);
  const months = totalsByMonth(books.bills, db.investments, db.payments).map((row) => ({ ...row, label: monthLabel(row.month) }));
  const landIds = new Set(LAND_CATEGORY_IDS);
  const constructionSpent = sum(books.bills, (bill) => (landIds.has(bill.root.id) ? 0 : bill.amount));

  const columns = useMemo<Column<ProjectFigures>[]>(() => {
    const money = (id: string, header: string, pick: (row: ProjectFigures) => number, strong?: boolean): Column<ProjectFigures> => ({
      id,
      header,
      align: "right",
      value: pick,
      cell: (row) => <span className={cn(strong && "font-medium", pick(row) < 0 && "text-danger")}>{fmt.money(pick(row))}</span>,
      footer: (rows) => fmt.money(sum(rows, pick)),
    });
    return [
      { id: "project", header: t("Project"), value: (row) => row.project.name, cell: (row) => <Link href={`/projects/${row.project.id}/payments`} className="font-medium underline-offset-3 hover:underline">{row.project.name}</Link>, footer: () => t("Total") },
      money("invested", t("Invested"), (row) => row.invested),
      money("spent", t("Expenses"), (row) => row.spent),
      money("paid", t("Paid"), (row) => row.paid),
      money("outstanding", t("Outstanding"), (row) => row.outstanding),
      money("available", t("Available funds"), (row) => row.available, true),
    ];
  }, [fmt]);

  return (
    <>
      <PageHeader title={t("Financial overview")} description={t("Where the money came from, what it was spent on, and what is left.")} actions={<AddInvestmentButton />} />
      <FigureStrip
        className="mb-4"
        items={[
          { label: t("Total project investment"), value: fmt.compact(totals.invested), note: t("Capital received") },
          { label: t("Total land investment"), value: fmt.compact(totals.landInvested), note: t("Part of the above") },
          { label: t("Total construction expenses"), value: fmt.compact(constructionSpent), note: t("Bills other than land") },
          { label: t("Total paid amount"), value: fmt.compact(totals.paid), note: t("Of {0} billed", fmt.compact(totals.spent)) },
          { label: t("Total outstanding amount"), value: fmt.compact(totals.outstanding), note: t("Billed, not yet paid") },
          { label: t("Total available funds"), value: fmt.compact(totals.available), note: t("Invested minus paid"), tone: totals.available < 0 ? "danger" : "positive" },
        ]}
      />
      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Panel title={t("Money in and out by month")} description={t("Investments received against payments made.")}>
          <TrendChart label={t("Monthly investments and payments")} data={months} series={[SERIES.invested, SERIES.paid]} height={260} />
        </Panel>
        <Panel title={t("Next payments due")} flush action={<Link href="/finance/payments" className="text-[0.8125rem] font-medium text-primary underline-offset-3 hover:underline">{t("All payments")}</Link>}>
          <DueList bills={upcomingBills(books.bills).slice(0, 6)} />
        </Panel>
      </div>
      <Panel title={t("Position by project")} description={t("Available funds are cash still held: investment minus payments. Outstanding bills will come out of it.")} flush>
        <DataTable
          rows={figures}
          columns={columns}
          rowId={(row) => row.project.id}
          rowHref={(row) => `/projects/${row.project.id}/payments`}
          initialSort={{ id: "invested", desc: true }}
          mobile={(row) => (
            <div>
              <Link href={`/projects/${row.project.id}/payments`} className="font-medium">
                {row.project.name}
              </Link>
              <dl className="num mt-1.5 grid grid-cols-3 gap-2 text-[0.8125rem]">
                {[[t("Invested"), row.invested], [t("Paid"), row.paid], [t("Available"), row.available]].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="font-medium">{fmt.compact(Number(value))}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        />
      </Panel>
    </>
  );
}
