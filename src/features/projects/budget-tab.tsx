"use client";

import { SERIES, TrendChart } from "@/components/charts/charts";
import { BudgetMeter } from "@/components/shared/meters";
import { FigureStrip, Panel } from "@/components/shared/page";
import { LAND_CATEGORY_IDS } from "@/config/constants";
import { useApp } from "@/hooks/use-app";
import { share, sum, totalsByMonth } from "@/lib/books";
import { monthLabel } from "@/lib/dates";
import { percent } from "@/lib/format";
import { t } from "@/i18n";
import { useProject, useProjectBills } from "./workspace";

export function BudgetTab() {
  const { fmt } = useApp();
  const row = useProject();
  const bills = useProjectBills();
  const { budget } = row.project;
  const landSpent = sum(bills, (bill) => (LAND_CATEGORY_IDS.includes(bill.root.id) ? bill.amount : 0));
  const lines = [
    { label: t("Land"), note: t("Purchase and registration"), plan: budget.land, spent: landSpent },
    { label: t("Construction and additional"), note: t("Includes {0} for additional costs", fmt.compact(budget.additional)), plan: budget.construction + budget.additional, spent: row.spent - landSpent },
  ];

  const monthly = totalsByMonth(bills, [], []);
  const months = monthly.map((month, index) => ({
    label: monthLabel(month.month),
    spent: sum(monthly.slice(0, index + 1), (item) => item.spent),
    budget: row.budget,
  }));

  const gap = row.used - row.progress;

  return (
    <div className="grid grid-cols-1 gap-4">
      <FigureStrip
        items={[
          { label: t("Total budget"), value: fmt.money(row.budget) },
          { label: t("Spent"), value: fmt.money(row.spent), note: t("{0} of budget", percent(row.used)) },
          { label: t("Remaining"), value: fmt.money(row.remaining), tone: row.remaining < 0 ? "danger" : undefined },
          { label: t("Spending against work"), value: Math.abs(gap) < 5 ? t("In step") : gap > 0 ? t("{0} points ahead", Math.round(gap)) : t("{0} points behind", Math.round(-gap)), note: t("{0} spent, {1} built", percent(row.used), percent(row.progress)) },
        ]}
      />
      <Panel title={t("Plan against actual")} description={t("Each bar is the share of that estimate already billed.")}>
        <ul className="grid gap-5">
          {lines.map((line) => {
            const used = share(line.spent, line.plan);
            return (
              <li key={line.label}>
                <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-4">
                  <p>
                    <span className="font-medium">{line.label}</span> <span className="text-[0.8125rem] text-muted-foreground">{line.note}</span>
                  </p>
                  <p className="num text-[0.8125rem]">
                    <span className="font-medium">{fmt.money(line.spent)}</span>{" "}{t("of {0}", fmt.money(line.plan))}
                  </p>
                </div>
                <BudgetMeter used={used} />
                <p className={line.plan < line.spent ? "mt-1 text-xs text-danger" : "mt-1 text-xs text-muted-foreground"}>{line.plan < line.spent ? t("{0} over the estimate", fmt.money(line.spent - line.plan)) : t("{0} left, {1} used", fmt.money(line.plan - line.spent), percent(used))}</p>
              </li>
            );
          })}
        </ul>
      </Panel>
      <Panel title={t("Spending to date against budget")} description={t("Running total of bills, month by month.")}>
        <TrendChart label={t("Cumulative spending against total budget")} data={months} series={[SERIES.budget, SERIES.spent]} height={260} />
      </Panel>
    </div>
  );
}
