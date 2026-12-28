"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo } from "react";
import { confirm } from "@/components/shared/confirm";
import { type Column, DataTable, ExportButton } from "@/components/shared/data-table";
import { FileLink } from "@/components/shared/file-preview";
import { FilterBar, FilterSelect, PeriodFilter, usePeriod } from "@/components/shared/filter-bar";
import { FigureStrip, PageHeader, Panel } from "@/components/shared/page";
import { RowActions } from "@/components/shared/row-actions";
import { Status } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { useApp } from "@/hooks/use-app";
import { matches, useFilters } from "@/hooks/use-filters";
import { useOptions } from "@/hooks/use-options";
import { sum, totalFigures } from "@/lib/books";
import { inRange } from "@/lib/dates";
import { plural } from "@/lib/format";
import { financeService } from "@/services";
import { openModal } from "@/store/modal-store";
import type { Investment } from "@/types";

const PURPOSES = [
  { value: "land", label: "Land" },
  { value: "construction", label: "Construction" },
];

const Purpose = ({ item }: { item: Investment }) => <Status tone={item.purpose === "land" ? "info" : "positive"}>{item.purpose === "land" ? "Land" : "Construction"}</Status>;

function InvestmentActions({ item }: { item: Investment }) {
  const { can, fmt } = useApp();
  return (
    <RowActions
      label={item.number}
      actions={[
        { label: "Edit", icon: Pencil, onSelect: () => openModal("investment", { investment: item }), hidden: !can("finance", "edit") },
        {
          label: "Delete",
          icon: Trash2,
          destructive: true,
          hidden: !can("finance", "delete"),
          onSelect: () => confirm({ title: `Delete ${item.number}?`, description: `Available funds will drop by ${fmt.money(item.amount)}.`, confirmLabel: "Delete investment", success: "Investment deleted", action: () => financeService.removeInvestment(item.id) }),
        },
      ]}
    />
  );
}

export function InvestmentTable({ items, projectId }: { items: Investment[]; projectId?: string }) {
  const { books, can, fmt } = useApp();
  const options = useOptions();
  const { values, set, reset, active, changed } = useFilters({ search: "", project: "", purpose: "" });
  const period = usePeriod("all");
  const columns = useMemo<Column<Investment>[]>(() => {
    const projectOf = (item: Investment) => books.projects.get(item.projectId)?.name ?? "";
    const list: (Column<Investment> | false)[] = [
      { id: "source", header: "Source", value: (item) => item.source, cell: (item) => (<span className="block min-w-44"><span className="font-medium">{item.source}</span><span className="num block text-xs text-muted-foreground">{item.number}</span></span>), footer: () => "Total" },
      !projectId && { id: "project", header: "Project", value: projectOf },
      { id: "purpose", header: "Meant for", value: (item) => item.purpose, cell: (item) => <Purpose item={item} /> },
      { id: "date", header: "Date", value: (item) => item.date, cell: (item) => <span className="num whitespace-nowrap">{fmt.date(item.date)}</span> },
      { id: "method", header: "Method", value: (item) => item.method },
      { id: "reference", header: "Reference", value: (item) => item.reference, cell: (item) => <span className="num">{item.reference}</span> },
      { id: "document", header: "Document", cell: (item) => (item.document ? <FileLink compact file={item.document} title={item.source} details={[["Amount", fmt.money(item.amount)], ["Date", fmt.date(item.date)]]} /> : <span className="text-muted-foreground">None</span>) },
      { id: "amount", header: "Amount", align: "right", value: (item) => item.amount, cell: (item) => <span className="font-medium">{fmt.money(item.amount)}</span>, footer: (rows) => fmt.money(sum(rows, (row) => row.amount)) },
      { id: "actions", header: "", cell: (item) => <InvestmentActions item={item} /> },
    ];
    return list.filter((column) => column !== false);
  }, [books, fmt, projectId]);

  const rows = items.filter(
    (item) =>
      matches(values.search, item.source, item.number, item.reference, books.projects.get(item.projectId)?.name) &&
      (!values.project || item.projectId === values.project) &&
      (!values.purpose || item.purpose === values.purpose) &&
      inRange(item.date, period.range),
  );
  return (
    <Panel flush>
      <div className="border-b p-3">
        <FilterBar search={values.search} onSearch={(value) => set("search", value)} searchPlaceholder="Search investments" active={active + (period.changed ? 1 : 0)} changed={changed || period.changed} onReset={() => { reset(); period.reset(); }} actions={can("finance", "export") && <ExportButton filename="investments" columns={columns} rows={rows} />}>
          {!projectId && <FilterSelect label="Project" value={values.project} onChange={(value) => set("project", value)} options={options.projects} />}
          <FilterSelect label="Meant for" value={values.purpose} onChange={(value) => set("purpose", value)} options={PURPOSES} />
          <PeriodFilter state={period.state} onChange={period.setState} />
        </FilterBar>
      </div>
      <DataTable
        rows={rows}
        columns={columns}
        rowId={(item) => item.id}
        initialSort={{ id: "date", desc: true }}
        empty={{ title: items.length ? "No investments match these filters" : "No investments yet", description: items.length ? "Clear a filter or widen the dates." : "Record the money put into this project." }}
        mobile={(item) => (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium">{item.source}</p>
              <p className="text-[0.8125rem] text-muted-foreground">{books.projects.get(item.projectId)?.name}</p>
              <p className="num mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <Purpose item={item} /> {fmt.date(item.date)}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <span className="num font-semibold">{fmt.money(item.amount)}</span>
              <InvestmentActions item={item} />
            </div>
          </div>
        )}
      />
    </Panel>
  );
}

export function AddInvestmentButton({ projectId }: { projectId?: string }) {
  const { can } = useApp();
  if (!can("finance", "create")) return null;
  return (
    <Button onClick={() => openModal("investment", { projectId })}>
      <Plus /> Record investment
    </Button>
  );
}

export function InvestmentsPage() {
  const { db, books, fmt } = useApp();
  const totals = totalFigures([...books.figures.values()]);
  return (
    <>
      <PageHeader title="Investments" description="Money put into projects by owners, partners, lenders and buyers." actions={<AddInvestmentButton />} />
      <FigureStrip
        className="mb-4"
        items={[
          { label: "Total invested", value: fmt.compact(totals.invested), note: plural(db.investments.length, "transaction") },
          { label: "For land", value: fmt.compact(totals.landInvested) },
          { label: "For construction", value: fmt.compact(totals.constructionInvested) },
          { label: "Still available", value: fmt.compact(totals.available), note: "Invested, not yet paid out" },
        ]}
      />
      <InvestmentTable items={db.investments} />
    </>
  );
}
