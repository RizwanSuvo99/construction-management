"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ColumnChart, RankedBars, RowChart, SERIES, TrendChart } from "@/components/charts/charts";
import { CategoryIcon } from "@/components/shared/category-icon";
import { FilterBar, FilterSelect, PeriodFilter, usePeriod } from "@/components/shared/filter-bar";
import { BudgetMeter, StageStrip } from "@/components/shared/meters";
import { type Fact, PageHeader, Panel } from "@/components/shared/page";
import { ProjectStatusBadge, Status } from "@/components/shared/status";
import { ActivityFeed } from "@/features/activity/activity-feed";
import { DueList } from "@/features/finance/due-list";
import { useApp } from "@/hooks/use-app";
import { useFilters } from "@/hooks/use-filters";
import { useOptions } from "@/hooks/use-options";
import { type Books, buildBooks, buildLedger, groupBy, type ProjectFigures, projectsNeedingAttention, sum, totalFigures, totalsByCategory, totalsByMonth, upcomingBills } from "@/lib/books";
import { inRange, monthLabel, RANGE_LABELS } from "@/lib/dates";
import { percent, plural, shortLocation } from "@/lib/format";
import { cn } from "@/lib/utils";
import { digits, isBangla, t } from "@/i18n";
import type { Database, ProjectStatus } from "@/types";

const More = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="text-[0.8125rem] font-medium text-primary underline-offset-3 hover:underline">
    {children}
  </Link>
);

const shortName = (row: ProjectFigures) => t(row.project.location.district);

/** Narrows the books to one project so every panel follows the same filter. */
function narrow(db: Database, books: Books, projectId: string): Books {
  if (!projectId) return books;
  const only = <T extends { projectId: string }>(items: T[]) => items.filter((item) => item.projectId === projectId);
  const expenses = only(db.expenses);
  const ids = new Set(expenses.map((item) => item.id));
  return buildBooks({
    ...db,
    projects: db.projects.filter((item) => item.id === projectId),
    expenses,
    investments: only(db.investments),
    payments: db.payments.filter((item) => ids.has(item.expenseId)),
    stages: only(db.stages),
    activity: db.activity.filter((item) => item.projectId === projectId),
  });
}

export function DashboardPage() {
  const { db, books: allBooks, can, fmt, settings, user } = useApp();
  const options = useOptions();
  const period = usePeriod("year");
  const { values, set, reset, active, changed } = useFilters({ project: "" });
  const books = useMemo(() => narrow(db, allBooks, values.project), [db, allBooks, values.project]);
  const { range } = period;

  const figures = [...books.figures.values()];
  const live = figures.filter((row) => !row.project.archived);
  const totals = totalFigures(figures);
  const bills = books.bills.filter((bill) => inRange(bill.date, range));
  const investments = books.db.investments.filter((item) => inRange(item.date, range));
  const count = (status: ProjectStatus) => live.filter((row) => row.project.status === status).length;
  const months = totalsByMonth(books.bills, books.db.investments, books.db.payments, range).map((row) => ({ ...row, label: monthLabel(row.month) }));
  const landIn = sum(investments, (item) => (item.purpose === "land" ? item.amount : 0));
  const constructionIn = sum(investments, (item) => (item.purpose === "construction" ? item.amount : 0));
  const spent = sum(bills, (bill) => bill.amount);
  const categories = totalsByCategory(bills);
  const periodName = period.state.preset === "custom" ? t("Custom range") : RANGE_LABELS[period.state.preset];

  const comparison = figures
    .map((row) => ({
      label: shortName(row),
      name: row.project.name,
      invested: sum(investments, (item) => (item.projectId === row.project.id ? item.amount : 0)),
      spent: sum(bills, (bill) => (bill.projectId === row.project.id ? bill.amount : 0)),
    }))
    .filter((row) => row.invested || row.spent)
    .sort((a, b) => b.invested - a.invested);

  return (
    <>
      <PageHeader title={t("Dashboard")} description={t("{0}, as seen by {1}", settings.company.name, user.name)} />
      <div className="mb-4">
        <FilterBar
          active={active + (period.changed ? 1 : 0)}
          changed={changed || period.changed}
          onReset={() => {
            reset();
            period.reset();
          }}
        >
          <PeriodFilter state={period.state} onChange={period.setState} />
          <FilterSelect label={t("Project")} value={values.project} onChange={(value) => set("project", value)} options={options.projects} className="md:w-60" />
        </FilterBar>
      </div>

      <section aria-label={t("Summary")} className="mb-4 grid overflow-hidden rounded-md border bg-card lg:grid-cols-[17rem_1fr_1fr]">
        <ProjectCounts total={live.length} counts={{ active: count("active"), completed: count("completed"), "on-hold": count("on-hold"), planning: count("planning") }} />
        <FigureBlock
          title={periodName}
          className="border-t lg:border-t-0 lg:border-l"
          items={[
            { label: t("Total land investment"), value: fmt.compact(landIn) },
            { label: t("Total construction investment"), value: fmt.compact(constructionIn) },
            { label: t("Total expenses"), value: fmt.compact(spent), note: plural(bills.length, "bill") },
          ]}
        />
        <FigureBlock
          title={t("Position today")}
          className="border-t lg:border-t-0 lg:border-l"
          items={[
            { label: t("Total remaining budget"), value: fmt.compact(totals.remaining), note: t("Of {0}", fmt.compact(totals.budget)), tone: totals.remaining < 0 ? "danger" : undefined },
            { label: t("Outstanding payments"), value: fmt.compact(totals.outstanding), note: t("{0} overdue", fmt.compact(sum(books.bills, (bill) => (bill.overdue ? bill.due : 0)))) },
            { label: t("Available funds"), value: fmt.compact(totals.available), note: t("Invested minus paid"), tone: totals.available < 0 ? "danger" : undefined },
          ]}
        />
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Panel title={t("Monthly investment and expenditure")} description={t("Capital received against bills raised.")}>
          <ColumnChart label={t("Monthly investment against expenditure")} data={months} series={[SERIES.invested, SERIES.spent]} height={250} />
        </Panel>
        <Attention books={books} threshold={settings.notifications.budgetThreshold} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Panel title={t("Project budget utilization")} description={t("Bar: budget spent. Line: work done. A bar past its line is spending ahead of the work.")} flush action={<More href="/projects">{t("All projects")}</More>}>
          <Utilization rows={live} />
        </Panel>
        <Panel title={t("Upcoming payment deadlines")} flush action={can("finance", "view") && <More href="/finance/payments">{t("All payments")}</More>}>
          <DueList bills={upcomingBills(books.bills).slice(0, 8)} />
        </Panel>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel title={t("Expenses by category")} description={t("{0}. Open a category for its bills.", periodName)}>
          <RankedBars
            items={categories.slice(0, 9).map((row) => ({
              id: row.category.id,
              label: row.category.name,
              value: row.amount,
              display: fmt.compact(row.amount),
              note: percent((row.amount / spent) * 100),
              icon: <CategoryIcon icon={row.category.icon} color={row.category.color} className="size-5" />,
            }))}
            render={(item, content) => (
              <Link href={values.project ? `/projects/${values.project}/expenses/${item.id}` : `/expenses/categories/${item.id}`} className="block rounded-sm outline-none hover:bg-accent/45 focus-visible:ring-2 focus-visible:ring-ring">
                {content}
              </Link>
            )}
          />
          {categories.length > 9 && (
            <p className="mt-2 text-[0.8125rem] text-muted-foreground">
              {t("{0} worth {1}", plural(categories.length - 9, "more category", "more categories"), fmt.compact(sum(categories.slice(9), (row) => row.amount)))}
            </p>
          )}
        </Panel>
        <Panel title={t("Investment by project")} description={t("{0}, shown by district. Hover for the full name.", periodName)}>
          <RowChart label={t("Investment and expenses for each project")} data={comparison} series={[SERIES.invested, SERIES.spent]} />
        </Panel>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Panel title={t("Monthly expense trend")} description={t("Bills by the month they were raised.")}>
          <TrendChart label={t("Monthly expenses")} data={months} series={[SERIES.spent]} height={330} />
        </Panel>
        <Panel title={t("Projects by location")} description={t("Sites and their budgets in each division.")}>
          <Locations rows={live} />
        </Panel>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Panel title={t("Recent transactions")} flush action={can("finance", "view") && <More href="/finance/ledger">{t("Open ledger")}</More>}>
          <Transactions books={books} />
        </Panel>
        <Panel title={t("Recent project activity")} flush action={<More href="/activity">{t("Activity log")}</More>}>
          <ActivityFeed entries={books.db.activity.filter((entry) => entry.projectId)} limit={6} showProject />
        </Panel>
      </div>
    </>
  );
}

const STATUS_ORDER: { status: ProjectStatus; label: string; color: string }[] = [
  { status: "active", label: t("Active"), color: "bg-chart-1" },
  { status: "completed", label: t("Completed"), color: "bg-muted-foreground" },
  { status: "on-hold", label: t("On hold"), color: "bg-chart-2" },
  { status: "planning", label: t("Planning"), color: "bg-chart-3" },
];

function ProjectCounts({ total, counts }: { total: number; counts: Record<ProjectStatus, number> }) {
  return (
    <div className="p-4">
      <p className="text-[0.8125rem] text-muted-foreground">{t("Total projects")}</p>
      <p className="mt-0.5 text-3xl leading-none font-semibold">{digits(total)}</p>
      <div className="mt-3 flex h-2 gap-0.5" aria-hidden>
        {STATUS_ORDER.map(({ status, color }) => counts[status] > 0 && <span key={status} className={cn("rounded-[1px]", color)} style={{ flex: counts[status] }} />)}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-[0.8125rem]">
        {STATUS_ORDER.map(({ status, label, color }) => (
          <div key={status} className="flex items-center gap-1.5">
            <span aria-hidden className={cn("size-2 rounded-[1px]", color)} />
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="num ml-auto font-medium">{digits(counts[status])}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function FigureBlock({ title, items, className }: { title: string; items: Fact[]; className?: string }) {
  return (
    <div className={cn("p-4", className)}>
      <h2 className="text-[0.8125rem] font-semibold">{title}</h2>
      <dl className="mt-1 divide-y">
        {items.map((item) => (
          <div key={item.label} className="flex items-baseline justify-between gap-4 py-2 last:pb-0">
            <dt className="text-[0.8125rem] text-muted-foreground">{item.label}</dt>
            <dd className="text-right">
              <span className={cn("text-lg leading-none font-semibold", item.tone === "danger" && "text-danger")}>{item.value}</span>
              {item.note && <span className="mt-0.5 block text-xs text-muted-foreground">{item.note}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Attention({ books, threshold }: { books: Books; threshold: number }) {
  const items = projectsNeedingAttention(books, threshold);
  return (
    <Panel title={t("Projects requiring attention")} flush>
      {items.length ? (
        <ul className="max-h-80 divide-y overflow-y-auto">
          {items.map(({ project, severity, reasons }) => (
            <li key={project.id}>
              <Link href={`/projects/${project.id}`} className="block px-4 py-2.5 outline-none hover:bg-accent/45 focus-visible:bg-accent">
                <span className="flex items-start justify-between gap-3">
                  <span className="font-medium">{project.name}</span>
                  <Status tone={severity}>{severity === "danger" ? t("Act now") : t("Watch")}</Status>
                </span>
                <span className="mt-0.5 block text-[0.8125rem] text-muted-foreground">{reasons.map((reason) => `${reason}${isBangla ? "।" : "."}`).join(" ")}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 py-8 text-center text-muted-foreground">{t("Every project is within budget and on time.")}</p>
      )}
    </Panel>
  );
}

function Utilization({ rows }: { rows: ProjectFigures[] }) {
  const { fmt } = useApp();
  return (
    <ul className="divide-y">
      {[...rows]
        .sort((a, b) => b.used - a.used)
        .map((row) => (
          <li key={row.project.id}>
            <Link href={`/projects/${row.project.id}`} className="grid items-center gap-x-5 gap-y-2 px-4 py-2.5 outline-none hover:bg-accent/45 focus-visible:bg-accent md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_7rem]">
              <span className="flex min-w-0 items-center justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{row.project.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{shortLocation(row.project.location)}</span>
                </span>
                <ProjectStatusBadge status={row.project.status} />
              </span>
              <span className="grid gap-2">
                <BudgetMeter used={row.used} progress={row.progress} />
                <StageStrip stages={row.stages} className="h-1" />
              </span>
              <span className="num flex justify-between text-[0.8125rem] md:block md:text-right">
                <span className="block font-medium">{t("{0} spent", percent(row.used))}</span>
                <span className="block text-xs text-muted-foreground">{t("{0} left", fmt.compact(row.remaining))}</span>
              </span>
            </Link>
          </li>
        ))}
    </ul>
  );
}

function Locations({ rows }: { rows: ProjectFigures[] }) {
  const { fmt } = useApp();
  const items = [...groupBy(rows, (row) => row.project.location.division)]
    .map(([division, group]) => ({ id: division, label: t(division), value: group.length, display: digits(group.length), note: `${[...new Set(group.map((row) => t(row.project.location.district)))].join(", ")}, ${fmt.compact(sum(group, (row) => row.budget))}` }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  return <RankedBars items={items} />;
}

function Transactions({ books }: { books: Books }) {
  const { fmt } = useApp();
  const entries = useMemo(() => buildLedger(books).slice(-8).reverse(), [books]);
  if (!entries.length) return <p className="px-4 py-8 text-center text-muted-foreground">{t("No money has moved yet.")}</p>;
  return (
    <ul className="divide-y">
      {entries.map((entry) => (
        <li key={entry.id} className="flex items-start justify-between gap-4 px-4 py-2.5">
          <span className="min-w-0">
            <span className="block truncate font-medium">{entry.description}</span>
            <span className="num block truncate text-xs text-muted-foreground">
              {fmt.date(entry.date)}, {entry.project.name}
            </span>
          </span>
          <span className="num shrink-0 text-right">
            <span className={cn("block font-medium", entry.credit > 0 && "text-positive")}>
              {entry.credit ? "+" : "−"}
              {fmt.money(entry.credit || entry.debit)}
            </span>
            <span className="block text-xs text-muted-foreground">{t(entry.type)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
