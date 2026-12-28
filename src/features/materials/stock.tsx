"use client";

import { PackageMinus, Scale, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { asOptions } from "@/components/forms/fields";
import { type Column, DataTable, ExportButton } from "@/components/shared/data-table";
import { FilterBar, FilterSelect } from "@/components/shared/filter-bar";
import { PageHeader, Panel } from "@/components/shared/page";
import { RowActions } from "@/components/shared/row-actions";
import { Status } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { useApp } from "@/hooks/use-app";
import { matches, useFilters } from "@/hooks/use-filters";
import { useOptions } from "@/hooks/use-options";
import { projectStock, type StockLine, sum } from "@/lib/books";
import { openModal } from "@/store/modal-store";

export const StockLevel = ({ line }: { line: StockLine }) => (line.low ? <Status tone="danger">Low stock</Status> : line.remaining <= 0 ? <Status tone="neutral">Used up</Status> : <Status tone="positive">In stock</Status>);

function StockActions({ line }: { line: StockLine }) {
  const { can } = useApp();
  const start = { materialId: line.material.id, projectId: line.project?.id };
  if (line.project?.archived) return null;
  return (
    <RowActions
      label={line.material.name}
      actions={[
        { label: "Record use", icon: PackageMinus, onSelect: () => openModal("stock", { ...start, type: "usage" }), hidden: !can("materials", "create") || line.remaining <= 0 },
        { label: "Adjust stock", icon: Scale, onSelect: () => openModal("stock", { ...start, type: "adjustment" }), hidden: !can("materials", "create") },
        { label: "Buy more", icon: ShoppingCart, onSelect: () => openModal("expense", start), hidden: !can("expenses", "create") },
      ]}
    />
  );
}

/** Stock lines for one or many projects. Quantities use each material's own unit. */
export function StockTable({ lines, hideProject }: { lines: StockLine[]; hideProject?: boolean }) {
  const { fmt } = useApp();
  const columns = useStockColumns(hideProject);
  return (
    <DataTable
      rows={lines}
      columns={columns}
      rowId={(line) => line.key}
      initialSort={{ id: hideProject ? "material" : "project", desc: false }}
      empty={{ title: "No stock recorded", description: "Stock appears when an expense is linked to a material." }}
      mobile={(line) => (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <Link href={`/materials/${line.material.id}`} className="font-medium">
              {line.material.name}
            </Link>
            {!hideProject && <p className="text-[0.8125rem] text-muted-foreground">{line.project?.name}</p>}
            <p className="num mt-1 text-[0.8125rem]">
              <strong>
                {fmt.number(line.remaining)} {line.material.unit.toLowerCase()}
              </strong>{" "}
              left of {fmt.number(line.purchased)}
            </p>
            <div className="mt-1.5">
              <StockLevel line={line} />
            </div>
          </div>
          <StockActions line={line} />
        </div>
      )}
    />
  );
}

function useStockColumns(hideProject?: boolean) {
  const { fmt } = useApp();
  return useMemo<Column<StockLine>[]>(() => {
    const list: (Column<StockLine> | false)[] = [
      { id: "material", header: "Material", value: (line) => line.material.name, cell: (line) => <Link href={`/materials/${line.material.id}`} className="font-medium underline-offset-3 hover:underline">{line.material.name}</Link> },
      !hideProject && { id: "project", header: "Project", value: (line) => line.project?.name ?? "" },
      { id: "unit", header: "Unit", value: (line) => line.material.unit },
      { id: "purchased", header: "Purchased", align: "right", value: (line) => line.purchased, cell: (line) => fmt.number(line.purchased) },
      { id: "used", header: "Used", align: "right", value: (line) => line.used, cell: (line) => fmt.number(line.used) },
      { id: "adjusted", header: "Adjusted", align: "right", value: (line) => line.adjusted, cell: (line) => (line.adjusted > 0 ? "+" : "") + fmt.number(line.adjusted) },
      { id: "remaining", header: "Remaining", align: "right", value: (line) => line.remaining, cell: (line) => <span className="font-medium">{fmt.number(line.remaining)}</span> },
      { id: "average", header: "Average price", align: "right", value: (line) => Math.round(line.averagePrice * 100) / 100, cell: (line) => fmt.money(line.averagePrice) },
      { id: "value", header: "Purchase value", align: "right", value: (line) => line.purchaseValue, cell: (line) => fmt.money(line.purchaseValue) },
      { id: "level", header: "Level", value: (line) => (line.low ? "Low stock" : line.remaining <= 0 ? "Used up" : "In stock"), cell: (line) => <StockLevel line={line} /> },
      { id: "actions", header: "", cell: (line) => <StockActions line={line} /> },
    ];
    return list.filter((column) => column !== false);
  }, [fmt, hideProject]);
}

export function StockPage() {
  const { books, db, can, fmt } = useApp();
  const options = useOptions();
  const { values, set, reset, active, changed } = useFilters({ search: "", project: "", category: "", level: "" });
  const lines = projectStock(books);
  const columns = useStockColumns();
  const rows = lines.filter(
    (line) =>
      matches(values.search, line.material.name, line.project?.name) &&
      (!values.project || line.project?.id === values.project) &&
      (!values.category || line.material.category === values.category) &&
      (!values.level || (values.level === "low" ? line.low : !line.low)),
  );
  return (
    <>
      <PageHeader
        title="Project stock"
        description={`What each site has left. Stock on hand is worth ${fmt.compact(sum(lines, (line) => line.remaining * line.averagePrice))} at average purchase price.`}
        actions={
          can("materials", "create") && (
            <>
              <Button variant="outline" onClick={() => openModal("stock", { type: "adjustment" })}>
                <Scale /> Adjust stock
              </Button>
              <Button onClick={() => openModal("stock", { type: "usage" })}>
                <PackageMinus /> Record use
              </Button>
            </>
          )
        }
      />
      <Panel flush>
        <div className="border-b p-3">
          <FilterBar search={values.search} onSearch={(value) => set("search", value)} searchPlaceholder="Search stock" active={active} changed={changed} onReset={reset} actions={can("materials", "export") && <ExportButton filename="project-stock" columns={columns} rows={rows} />}>
            <FilterSelect label="Project" value={values.project} onChange={(value) => set("project", value)} options={options.projects} />
            <FilterSelect label="Category" value={values.category} onChange={(value) => set("category", value)} options={asOptions([...new Set(db.materials.map((item) => item.category))])} />
            <FilterSelect label="Level" value={values.level} onChange={(value) => set("level", value)} options={[{ value: "low", label: "Low stock" }, { value: "ok", label: "Not low" }]} />
          </FilterBar>
        </div>
        <StockTable lines={rows} />
      </Panel>
    </>
  );
}
