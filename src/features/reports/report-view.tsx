"use client";

import { Printer } from "lucide-react";
import { asOptions } from "@/components/forms/fields";
import { type Column, DataTable, ExportButton } from "@/components/shared/data-table";
import { FilterBar, FilterSelect, PeriodFilter, usePeriod } from "@/components/shared/filter-bar";
import { type Fact, FigureStrip, PageHeader, Panel } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { districtsOf } from "@/data/locations";
import { useApp } from "@/hooks/use-app";
import { useFilters } from "@/hooks/use-filters";
import { useOptions } from "@/hooks/use-options";
import { type Bill, inCategory, type ProjectFigures } from "@/lib/books";
import { inRange } from "@/lib/dates";
import type { Investment, Payment, Project } from "@/types";
import { REPORTS, type ReportSlug } from "./catalog";

type FilterName = "project" | "location" | "category" | "supplier" | "period";

/** Records left after the report's filters, ready for grouping. */
export interface ReportScope {
  bills: Bill[];
  investments: Investment[];
  payments: Payment[];
  projects: ProjectFigures[];
}

/** Filter state for a report. Only the filters named are shown and applied. */
export function useReportFilters(names: FilterName[]) {
  const { db, books, settings } = useApp();
  const options = useOptions();
  const { values, set, reset, active, changed } = useFilters({ project: "", division: "", district: "", category: "", supplier: "" });
  const period = usePeriod("all");
  const has = (name: FilterName) => names.includes(name);

  const projectFits = (project: Project) =>
    (!values.project || project.id === values.project) && (!values.division || project.location.division === values.division) && (!values.district || project.location.district === values.district);
  const projects = [...books.figures.values()].filter((row) => projectFits(row.project));
  const ids = new Set(projects.map((row) => row.project.id));
  const inPeriod = (date: string) => !has("period") || inRange(date, period.range);
  const billFits = (bill: Bill) => ids.has(bill.projectId) && (!values.category || inCategory(bill, values.category)) && (!values.supplier || bill.supplierId === values.supplier);

  const scope: ReportScope = {
    projects,
    bills: books.bills.filter((bill) => billFits(bill) && inPeriod(bill.date)),
    investments: db.investments.filter((item) => ids.has(item.projectId) && inPeriod(item.date)),
    payments: db.payments.filter((payment) => {
      const bill = books.billById.get(payment.expenseId);
      return !!bill && billFits(bill) && inPeriod(payment.date);
    }),
  };

  const bar = (
    <FilterBar
      active={active + (period.changed ? 1 : 0)}
      changed={changed || period.changed}
      onReset={() => {
        reset();
        period.reset();
      }}
    >
      {has("period") && <PeriodFilter state={period.state} onChange={period.setState} />}
      {has("project") && <FilterSelect label="Project" value={values.project} onChange={(value) => set("project", value)} options={options.projects} className="md:w-48" />}
      {has("location") && (
        <FilterSelect
          label="Division"
          value={values.division}
          onChange={(value) => {
            set("division", value);
            set("district", "");
          }}
          options={asOptions(settings.divisions)}
        />
      )}
      {has("location") && <FilterSelect label="District" value={values.district} onChange={(value) => set("district", value)} options={asOptions(values.division ? districtsOf(values.division) : [...new Set(db.projects.map((item) => item.location.district))].sort())} />}
      {has("category") && <FilterSelect label="Category" value={values.category} onChange={(value) => set("category", value)} options={options.categories} />}
      {has("supplier") && <FilterSelect label="Supplier" value={values.supplier} onChange={(value) => set("supplier", value)} options={options.suppliers} />}
    </FilterBar>
  );
  return { scope, bar };
}

export function ReportView<T>({ slug, filters, facts, chart, chartTitle, columns, rows, rowId, rowHref, initialSort }: { slug: ReportSlug; filters: React.ReactNode; facts?: Fact[]; chart?: React.ReactNode; chartTitle?: string; columns: Column<T>[]; rows: T[]; rowId: (row: T) => string; rowHref?: (row: T) => string; initialSort?: { id: string; desc: boolean } }) {
  const { can } = useApp();
  const report = REPORTS.find((item) => item.slug === slug);
  const [first, ...rest] = columns;
  const show = (column: Column<T>, row: T) => (column.cell ? column.cell(row) : column.value?.(row));
  return (
    <>
      <PageHeader
        title={`${report?.title} report`}
        description={report?.description}
        actions={
          <>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer /> Print
            </Button>
            {can("reports", "export") && <ExportButton filename={slug} columns={columns} rows={rows} />}
          </>
        }
      />
      <div className="mb-4">{filters}</div>
      {facts && <FigureStrip items={facts} className="mb-4" />}
      {chart && rows.length > 0 && (
        <Panel title={chartTitle} className="mb-4">
          {chart}
        </Panel>
      )}
      <Panel flush>
        <DataTable
          rows={rows}
          columns={columns}
          rowId={rowId}
          rowHref={rowHref}
          initialSort={initialSort}
          pageSize={25}
          empty={{ title: "Nothing to report for this selection", description: "Clear a filter or widen the dates." }}
          mobile={(row) => (
            <div>
              <div className="font-medium">{show(first, row)}</div>
              <dl className="num mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[0.8125rem]">
                {rest.map((column) => (
                  <div key={column.id} className="min-w-0">
                    <dt className="text-xs text-muted-foreground">{column.header}</dt>
                    <dd className="break-words">{show(column, row)}</dd>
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
