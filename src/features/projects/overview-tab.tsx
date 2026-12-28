"use client";

import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { RankedBars } from "@/components/charts/charts";
import { CategoryIcon } from "@/components/shared/category-icon";
import { FileLink } from "@/components/shared/file-preview";
import { BudgetMeter, StageStrip } from "@/components/shared/meters";
import { DetailList, FigureStrip, Panel } from "@/components/shared/page";
import { ActivityFeed } from "@/features/activity/activity-feed";
import { DueList } from "@/features/finance/due-list";
import { useApp } from "@/hooks/use-app";
import { totalsByCategory, upcomingBills } from "@/lib/books";
import { percent, plural } from "@/lib/format";
import { ProjectCover } from "./projects-page";
import { useProject, useProjectBills } from "./workspace";

const More = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="text-[0.8125rem] font-medium text-primary underline-offset-3 hover:underline">
    {children}
  </Link>
);

/** Spending by category; each row opens that category's bills for this project. */
export function CategoryBreakdown({ limit }: { limit?: number }) {
  const { fmt } = useApp();
  const { project, spent } = useProject();
  const totals = totalsByCategory(useProjectBills());
  return (
    <RankedBars
      items={totals.slice(0, limit).map((row) => ({
        id: row.category.id,
        label: row.category.name,
        value: row.amount,
        display: fmt.money(row.amount),
        note: `${percent((row.amount / spent) * 100)}, ${plural(row.bills, "bill")}`,
        icon: <CategoryIcon icon={row.category.icon} color={row.category.color} className="size-5" />,
      }))}
      render={(item, content) => (
        <Link href={`/projects/${project.id}/expenses/${item.id}`} className="block rounded-sm outline-none hover:bg-accent/45 focus-visible:ring-2 focus-visible:ring-ring">
          {content}
        </Link>
      )}
    />
  );
}

export function OverviewTab() {
  const { db, books, can, fmt } = useApp();
  const row = useProject();
  const { project } = row;
  const { location, land } = project;
  const bills = useProjectBills();
  const base = `/projects/${project.id}`;
  const recent = [...bills].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const manager = project.managerId ? books.employees.get(project.managerId) : undefined;
  const currentStage = row.stages.find((stage) => stage.percent < 100);

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,22rem)_1fr]">
        <div className="overflow-hidden rounded-md border bg-card">
          <ProjectCover row={row} className="h-44 border-b" />
          <div className="p-4">
            <div className="flex items-baseline justify-between">
              <p className="text-2xl font-semibold">{percent(row.progress)} built</p>
              <More href={`${base}/progress`}>Stages</More>
            </div>
            <StageStrip stages={row.stages} className="mt-2" />
            <p className="mt-2 text-[0.8125rem] text-muted-foreground">{currentStage ? `Now at ${currentStage.name.toLowerCase()}, ${currentStage.percent}% done` : "All stages are complete"}</p>
          </div>
        </div>
        <div className="grid content-start gap-4">
          <FigureStrip
            items={[
              { label: "Project budget", value: fmt.compact(row.budget), note: `Land ${fmt.compact(project.budget.land)}` },
              { label: "Total investment", value: fmt.compact(row.invested), note: `Land ${fmt.compact(row.landInvested)}` },
              { label: "Total expenditure", value: fmt.compact(row.spent), note: `${fmt.compact(row.paid)} paid` },
              { label: "Remaining budget", value: fmt.compact(row.remaining), tone: row.remaining < 0 ? "danger" : undefined, note: "Budget minus expenditure" },
              { label: "Outstanding", value: fmt.compact(row.outstanding), note: "Billed, not yet paid" },
              { label: "Available funds", value: fmt.compact(row.available), tone: row.available < 0 ? "danger" : undefined, note: "Invested minus paid" },
            ]}
            className="lg:grid-cols-3"
          />
          <Panel title="Budget against progress" action={<More href={`${base}/budget`}>Budget details</More>}>
            <BudgetMeter used={row.used} progress={row.progress} className="h-3" />
            <p className="mt-3 text-[0.8125rem] text-muted-foreground">
              {percent(row.used)} of the budget is spent and {percent(row.progress)} of the work is done, marked by the line.
            </p>
          </Panel>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Expense breakdown" description="Open a category to see its bills for this project." action={<More href={`${base}/expenses`}>All expenses</More>}>
          <CategoryBreakdown limit={8} />
        </Panel>
        <Panel title="Upcoming payments" flush action={can("finance", "view") && <More href={`${base}/payments`}>All payments</More>}>
          <DueList bills={upcomingBills(bills).slice(0, 6)} showProject={false} />
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel title="Recent expenses" flush>
          {recent.length ? (
            <ul className="divide-y">
              {recent.map((bill) => (
                <li key={bill.id}>
                  <Link href={`/expenses/${bill.id}`} className="flex items-center gap-3 px-4 py-2.5 outline-none hover:bg-accent/45 focus-visible:bg-accent">
                    <CategoryIcon icon={bill.category.icon} color={bill.category.color} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{bill.title}</span>
                      <span className="num block text-xs text-muted-foreground">
                        {fmt.date(bill.date)}, {bill.payee}
                      </span>
                    </span>
                    <span className="num font-medium">{fmt.money(bill.amount)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-8 text-center text-muted-foreground">No expenses recorded yet.</p>
          )}
        </Panel>
        <Panel title="Recent activity" flush action={<More href={`${base}/activity`}>Full history</More>}>
          <ActivityFeed entries={db.activity.filter((entry) => entry.projectId === project.id)} limit={5} />
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel title="Project information">
          <p className="mb-4 max-w-[70ch]">{project.description || "No description."}</p>
          <DetailList
            columns={2}
            items={[
              { label: "Type", value: project.type },
              { label: "Project manager", value: manager?.name ?? "Not assigned" },
              { label: "Start date", value: fmt.date(project.startDate) },
              { label: "Expected completion", value: fmt.date(project.expectedEndDate) },
              ...(project.actualEndDate ? [{ label: "Actual completion", value: fmt.date(project.actualEndDate) }] : []),
              { label: "Address", value: location.address },
              { label: "Area", value: [location.area, location.union].filter(Boolean).join(", ") || "Not specified" },
              { label: "Upazila, district, division", value: `${location.upazila}, ${location.district}, ${location.division}` },
              ...(location.latitude !== undefined && location.longitude !== undefined
                ? [
                    {
                      label: "Map coordinates",
                      value: (
                        <a className="num inline-flex items-center gap-1 text-primary underline-offset-3 hover:underline" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${location.latitude}&mlon=${location.longitude}#map=16/${location.latitude}/${location.longitude}`}>
                          {location.latitude}, {location.longitude} <ExternalLink className="size-3" aria-hidden />
                        </a>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        </Panel>
        <Panel title="Land information">
          <DetailList
            columns={2}
            items={[
              { label: "Total area", value: `${fmt.number(land.area)} ${land.unit.toLowerCase()}` },
              { label: "Purchase price", value: fmt.money(land.purchasePrice), note: land.area ? `${fmt.money(Math.round(land.purchasePrice / land.area))} per ${land.unit.toLowerCase()}` : undefined },
              { label: "Registration cost", value: fmt.money(land.registrationCost) },
              { label: "Development cost", value: fmt.money(land.developmentCost) },
              { label: "Ownership", value: land.ownership || "Not specified" },
              {
                label: "Land documents",
                value: land.documents.length ? (
                  <ul className="grid gap-1">
                    {land.documents.map((file) => (
                      <li key={file.id}>
                        <FileLink file={file} title={file.name} details={[["Project", project.name]]} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Link href={`${base}/documents`} className="text-primary underline-offset-3 hover:underline">
                    See project documents
                  </Link>
                ),
              },
            ]}
          />
        </Panel>
      </div>
    </div>
  );
}
