"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { NotFound } from "@/components/shared/not-found";
import { FigureStrip, PageHeader } from "@/components/shared/page";
import { useApp } from "@/hooks/use-app";
import { totalFigures } from "@/lib/books";
import { percent } from "@/lib/format";
import { REPORTS, type ReportSlug } from "./catalog";
import { CategoryReport, MonthlyReport, SupplierReport, YearlyReport } from "./money-reports";
import { t } from "@/i18n";
import { BudgetReport, LocationReport, MaterialReport, OutstandingReport, ProgressReport, ProjectReport } from "./project-reports";

const GROUPS: { title: string; slugs: ReportSlug[] }[] = [
  { title: t("Spending"), slugs: ["project-expenses", "category-expenses", "supplier-purchases", "material-purchases"] },
  { title: t("Money over time"), slugs: ["monthly-expenses", "yearly-financials", "outstanding-payments"] },
  { title: t("Projects"), slugs: ["budget-vs-actual", "location-investment", "project-progress"] },
];

export function ReportsPage() {
  const { books, fmt } = useApp();
  const totals = totalFigures([...books.figures.values()]);
  return (
    <>
      <PageHeader title={t("Reports & analytics")} description={t("Each report can be filtered, printed and exported as CSV.")} />
      <FigureStrip
        className="mb-5"
        items={[
          { label: t("Invested to date"), value: fmt.compact(totals.invested) },
          { label: t("Spent to date"), value: fmt.compact(totals.spent), note: t("{0} of all budgets", percent(totals.used)) },
          { label: t("Outstanding"), value: fmt.compact(totals.outstanding) },
          { label: t("Available funds"), value: fmt.compact(totals.available) },
        ]}
      />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        {GROUPS.map((group) => (
          <section key={group.title}>
            <h2 className="mb-2 font-semibold">{group.title}</h2>
            <ul className="divide-y overflow-hidden rounded-md border bg-card">
              {group.slugs.map((slug) => {
                const report = REPORTS.find((item) => item.slug === slug);
                return (
                  <li key={slug}>
                    <Link href={`/reports/${slug}`} className="flex items-center gap-3 px-4 py-3 outline-none hover:bg-accent/45 focus-visible:bg-accent">
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{report?.title}</span>
                        <span className="block text-[0.8125rem] text-muted-foreground">{report?.description}</span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

const VIEWS: Record<ReportSlug, React.ComponentType> = {
  "project-expenses": ProjectReport,
  "category-expenses": CategoryReport,
  "location-investment": LocationReport,
  "supplier-purchases": SupplierReport,
  "monthly-expenses": MonthlyReport,
  "yearly-financials": YearlyReport,
  "budget-vs-actual": BudgetReport,
  "outstanding-payments": OutstandingReport,
  "material-purchases": MaterialReport,
  "project-progress": ProgressReport,
};

export function ReportPage() {
  const { slug } = useParams<{ slug: string }>();
  const View = VIEWS[slug as ReportSlug];
  return View ? <View /> : <NotFound what={t("report")} href="/reports" back={t("All reports")} />;
}
