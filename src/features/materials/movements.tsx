"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { confirm } from "@/components/shared/confirm";
import { type Column, DataTable, ExportButton } from "@/components/shared/data-table";
import { FilterBar, FilterSelect, PeriodFilter, usePeriod } from "@/components/shared/filter-bar";
import { PageHeader, Panel } from "@/components/shared/page";
import { RowActions } from "@/components/shared/row-actions";
import { Status, type Tone } from "@/components/shared/status";
import { useApp } from "@/hooks/use-app";
import { unitName } from "@/lib/format";
import { matches, useFilters } from "@/hooks/use-filters";
import { useOptions } from "@/hooks/use-options";
import { inRange } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { materialService } from "@/services";
import { t } from "@/i18n";
import type { InventoryTransaction, InventoryTransactionType } from "@/types";

const TYPES: Record<InventoryTransactionType, { label: string; tone: Tone }> = {
  purchase: { label: t("Purchase"), tone: "positive" },
  usage: { label: t("Used"), tone: "info" },
  adjustment: { label: t("Adjustment"), tone: "warning" },
};

function MovementActions({ row }: { row: InventoryTransaction }) {
  const { can } = useApp();
  if (row.type === "purchase") return null;
  return (
    <RowActions
      label={t("movement")}
      actions={[
        {
          label: t("Delete"),
          icon: Trash2,
          destructive: true,
          hidden: !can("materials", "delete"),
          onSelect: () => confirm({ title: t("Delete this movement?"), description: t("The quantity goes back to what it was before."), confirmLabel: t("Delete movement"), success: t("Movement deleted"), action: () => materialService.removeMovement(row.id) }),
        },
      ]}
    />
  );
}

export function MovementTable({ rows, hideProject, hideMaterial }: { rows: InventoryTransaction[]; hideProject?: boolean; hideMaterial?: boolean }) {
  const { books, fmt, can } = useApp();
  const options = useOptions();
  const { values, set, reset, active, changed } = useFilters({ search: "", material: "", project: "", type: "" });
  const period = usePeriod("all");
  const columns = useMemo<Column<InventoryTransaction>[]>(() => {
    const list: (Column<InventoryTransaction> | false)[] = [
      { id: "date", header: t("Date"), value: (row) => row.date, cell: (row) => <span className="num whitespace-nowrap">{fmt.date(row.date)}</span> },
      !hideMaterial && { id: "material", header: t("Material"), value: (row) => books.materials.get(row.materialId)?.name ?? "", cell: (row) => <span className="font-medium">{books.materials.get(row.materialId)?.name}</span> },
      !hideProject && { id: "project", header: t("Project"), value: (row) => books.projects.get(row.projectId)?.name ?? "" },
      { id: "type", header: t("Type"), value: (row) => TYPES[row.type].label, cell: (row) => <Status tone={TYPES[row.type].tone}>{TYPES[row.type].label}</Status> },
      {
        id: "quantity",
        header: t("Quantity"),
        align: "right",
        value: (row) => row.quantity,
        cell: (row) => (
          <span className={cn("font-medium", row.quantity > 0 && "text-positive")}>
            {row.quantity > 0 ? "+" : "−"}
            {fmt.number(Math.abs(row.quantity))} {unitName(books.materials.get(row.materialId)?.unit)}
          </span>
        ),
      },
      { id: "note", header: t("Note"), value: (row) => row.note, cell: (row) => (row.expenseId ? <Link href={`/expenses/${row.expenseId}`} className="text-primary underline-offset-3 hover:underline">{row.note}</Link> : row.note) },
      { id: "actions", header: "", cell: (row) => <MovementActions row={row} /> },
    ];
    return list.filter((column) => column !== false);
  }, [books, fmt, hideMaterial, hideProject]);
  const shown = rows.filter(
    (row) =>
      matches(values.search, row.note, books.materials.get(row.materialId)?.name, books.projects.get(row.projectId)?.name) &&
      (!values.material || row.materialId === values.material) &&
      (!values.project || row.projectId === values.project) &&
      (!values.type || row.type === values.type) &&
      inRange(row.date, period.range),
  );
  return (
    <>
      <div className="border-b p-3">
        <FilterBar search={values.search} onSearch={(value) => set("search", value)} searchPlaceholder={t("Search movements")} active={active + (period.changed ? 1 : 0)} changed={changed || period.changed} onReset={() => { reset(); period.reset(); }} actions={can("materials", "export") && <ExportButton filename="stock-movements" columns={columns} rows={shown} />}>
          {!hideMaterial && <FilterSelect label={t("Material")} value={values.material} onChange={(value) => set("material", value)} options={options.materials} />}
          {!hideProject && <FilterSelect label={t("Project")} value={values.project} onChange={(value) => set("project", value)} options={options.projects} />}
          <FilterSelect label={t("Type")} value={values.type} onChange={(value) => set("type", value)} options={Object.entries(TYPES).map(([value, { label }]) => ({ value, label }))} className="md:w-36" />
          <PeriodFilter state={period.state} onChange={period.setState} />
        </FilterBar>
      </div>
      <DataTable
        rows={shown}
        columns={columns}
        rowId={(row) => row.id}
        initialSort={{ id: "date", desc: true }}
        empty={{ title: t("No stock movements"), description: t("Purchases, use and corrections are listed here.") }}
        mobile={(row) => (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium">{books.materials.get(row.materialId)?.name}</p>
              <p className="text-[0.8125rem] text-muted-foreground">{row.note}</p>
              <p className="num mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                <Status tone={TYPES[row.type].tone}>{TYPES[row.type].label}</Status> {fmt.date(row.date)}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <span className={cn("num font-semibold", row.quantity > 0 && "text-positive")}>
                {row.quantity > 0 ? "+" : "−"}
                {fmt.number(Math.abs(row.quantity))}
              </span>
              <MovementActions row={row} />
            </div>
          </div>
        )}
      />
    </>
  );
}

export function MovementsPage() {
  const { db } = useApp();
  return (
    <>
      <PageHeader title={t("Material movements")} description={t("Every quantity that came in, was used, or was corrected.")} />
      <Panel flush>
        <MovementTable rows={db.inventory} />
      </Panel>
    </>
  );
}
