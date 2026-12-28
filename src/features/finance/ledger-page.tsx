"use client";

import { useMemo, useState } from "react";
import { type Column, DataTable, ExportButton } from "@/components/shared/data-table";
import { FilterBar, FilterSelect, PeriodFilter, usePeriod } from "@/components/shared/filter-bar";
import { FigureStrip, PageHeader, Panel } from "@/components/shared/page";
import { useApp } from "@/hooks/use-app";
import { matches } from "@/hooks/use-filters";
import { useOptions } from "@/hooks/use-options";
import { buildLedger, type LedgerEntry, sum } from "@/lib/books";
import { inRange } from "@/lib/dates";
import { t } from "@/i18n";
import { cn } from "@/lib/utils";

export function LedgerPage() {
  const { books, can, fmt } = useApp();
  const options = useOptions();
  const [search, setSearch] = useState("");
  const [project, setProject] = useState("");
  const [type, setType] = useState("");
  const period = usePeriod("year");

  // The balance runs over the whole book for the chosen project, then the view is narrowed.
  const ledger = useMemo(() => buildLedger(books, project || undefined), [books, project]);
  const { from } = period.range;
  const opening = from ? (ledger.filter((entry) => entry.date < from).at(-1)?.balance ?? 0) : 0;
  const inPeriod = ledger.filter((entry) => inRange(entry.date, period.range));
  const rows = inPeriod.filter((entry) => (!type || entry.type === type) && matches(search, entry.number, entry.description, entry.category, entry.reference, entry.project.name));
  const closing = inPeriod.at(-1)?.balance ?? opening;

  const columns = useMemo<Column<LedgerEntry & { order: number }>[]>(
    () => [
      { id: "order", header: t("Date"), value: (row) => row.order, cell: (row) => <span className="num whitespace-nowrap">{fmt.date(row.date)}</span>, footer: () => t("Total") },
      { id: "number", header: t("Transaction"), value: (row) => row.number, cell: (row) => <span className="num whitespace-nowrap">{row.number}</span> },
      { id: "project", header: t("Project"), value: (row) => row.project.name },
      { id: "type", header: t("Type"), value: (row) => row.type },
      { id: "category", header: t("Category"), value: (row) => row.category },
      { id: "description", header: t("Description"), value: (row) => row.description, cell: (row) => <span className="block min-w-52">{row.description}</span> },
      { id: "reference", header: t("Reference"), value: (row) => row.reference, cell: (row) => <span className="num whitespace-nowrap">{row.reference}</span> },
      { id: "debit", header: t("Debit (out)"), align: "right", value: (row) => row.debit, cell: (row) => (row.debit ? fmt.money(row.debit) : ""), footer: (all) => fmt.money(sum(all, (row) => row.debit)) },
      { id: "credit", header: t("Credit (in)"), align: "right", value: (row) => row.credit, cell: (row) => (row.credit ? <span className="text-positive">{fmt.money(row.credit)}</span> : ""), footer: (all) => fmt.money(sum(all, (row) => row.credit)) },
      { id: "balance", header: t("Balance"), align: "right", value: (row) => row.balance, cell: (row) => <span className={cn("font-medium", row.balance < 0 && "text-danger")}>{fmt.money(row.balance)}</span> },
    ],
    [fmt],
  );
  const position = new Map(ledger.map((entry, index) => [entry.id, index]));
  const ordered = rows.map((row) => ({ ...row, order: position.get(row.id) ?? 0 }));
  const csvColumns = columns.map((column) => (column.id === "order" ? { ...column, value: (row: LedgerEntry) => row.date } : column));

  return (
    <>
      <PageHeader title={t("Ledger")} description={t("A cash book of investments received and payments made. A bill appears here only when money is paid against it.")} />
      <FigureStrip
        className="mb-4"
        items={[
          { label: t("Opening balance"), value: fmt.money(opening) },
          { label: t("Credit, money in"), value: fmt.money(sum(inPeriod, (entry) => entry.credit)) },
          { label: t("Debit, money out"), value: fmt.money(sum(inPeriod, (entry) => entry.debit)) },
          { label: t("Closing balance"), value: fmt.money(closing), tone: closing < 0 ? "danger" : undefined },
        ]}
      />
      <Panel flush>
        <div className="border-b p-3">
          <FilterBar
            search={search}
            onSearch={setSearch}
            searchPlaceholder={t("Search ledger")}
            active={[project, type].filter(Boolean).length + (period.changed ? 1 : 0)}
            changed={!!(search || project || type) || period.changed}
            onReset={() => {
              setSearch("");
              setProject("");
              setType("");
              period.reset();
            }}
            actions={can("finance", "export") && <ExportButton filename="ledger" columns={csvColumns} rows={ordered} />}
          >
            <FilterSelect label={t("Project")} value={project} onChange={setProject} options={options.projects} />
            <FilterSelect label={t("Type")} value={type} onChange={setType} options={[{ value: "Investment", label: t("Investment") }, { value: "Payment", label: t("Payment") }]} />
            <PeriodFilter state={period.state} onChange={period.setState} />
          </FilterBar>
        </div>
        <DataTable
          rows={ordered}
          columns={columns}
          rowId={(row) => row.id}
          pageSize={25}
          initialSort={{ id: "order", desc: true }}
          empty={{ title: t("No transactions in this view"), description: t("Clear a filter or widen the dates.") }}
          mobile={(row) => (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium">{row.description}</p>
                <p className="text-[0.8125rem] text-muted-foreground">{row.project.name}</p>
                <p className="num mt-0.5 text-xs text-muted-foreground">
                  {fmt.date(row.date)}, {row.number}
                </p>
              </div>
              <div className="num shrink-0 text-right">
                <p className={cn("font-semibold", row.credit > 0 && "text-positive")}>
                  {row.credit ? "+" : "−"}
                  {fmt.money(row.credit || row.debit)}
                </p>
                <p className="text-xs text-muted-foreground">{t("Balance {0}", fmt.compact(row.balance))}</p>
              </div>
            </div>
          )}
        />
      </Panel>
    </>
  );
}
