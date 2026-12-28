"use client";

import { Pencil, Plus, ShoppingCart, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo } from "react";
import { asOptions } from "@/components/forms/fields";
import { confirm } from "@/components/shared/confirm";
import { type Column, DataTable, ExportButton } from "@/components/shared/data-table";
import { FilterBar, FilterSelect } from "@/components/shared/filter-bar";
import { NotFound } from "@/components/shared/not-found";
import { FigureStrip, PageHeader, Panel } from "@/components/shared/page";
import { RowActions } from "@/components/shared/row-actions";
import { Status } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { ExpenseTable } from "@/features/expenses/expense-table";
import { useApp } from "@/hooks/use-app";
import { matches, useFilters } from "@/hooks/use-filters";
import { materialTotals, projectStock, type StockLine, sum } from "@/lib/books";
import { plural } from "@/lib/format";
import { materialService } from "@/services";
import { openModal } from "@/store/modal-store";
import type { Material } from "@/types";
import { MovementTable } from "./movements";
import { StockTable } from "./stock";

const confirmDelete = (material: Material, onDone?: () => void) =>
  confirm({ title: `Delete ${material.name}?`, description: "Only a material without any stock history can be deleted.", confirmLabel: "Delete material", success: "Material deleted", action: () => materialService.remove(material.id), onDone });

const LowNote = ({ line }: { line: StockLine }) => (line.lowProjects ? <Status tone="danger">Low at {plural(line.lowProjects, "project")}</Status> : line.purchased ? <Status tone="positive">Enough</Status> : <Status tone="neutral">Never bought</Status>);

function MaterialActions({ material }: { material: Material }) {
  const { can } = useApp();
  return (
    <RowActions
      label={material.name}
      actions={[
        { label: "Record purchase", icon: ShoppingCart, onSelect: () => openModal("expense", { materialId: material.id }), hidden: !can("expenses", "create") },
        { label: "Edit", icon: Pencil, onSelect: () => openModal("material", { material }), hidden: !can("materials", "edit") },
        { label: "Delete", icon: Trash2, destructive: true, onSelect: () => confirmDelete(material), hidden: !can("materials", "delete") },
      ]}
    />
  );
}

export function MaterialsPage() {
  const { books, db, can, fmt } = useApp();
  const { values, set, reset, active, changed } = useFilters({ search: "", category: "" });
  const lines = materialTotals(books);
  const rows = lines.filter((line) => matches(values.search, line.material.name, line.material.category) && (!values.category || line.material.category === values.category));
  const columns = useMemo<Column<StockLine>[]>(
    () => [
      { id: "name", header: "Material", value: (line) => line.material.name, cell: (line) => <Link href={`/materials/${line.material.id}`} className="font-medium underline-offset-3 hover:underline">{line.material.name}</Link>, footer: () => "Total" },
      { id: "category", header: "Category", value: (line) => line.material.category },
      { id: "unit", header: "Unit", value: (line) => line.material.unit },
      { id: "purchased", header: "Purchased", align: "right", value: (line) => line.purchased, cell: (line) => fmt.number(line.purchased) },
      { id: "used", header: "Used", align: "right", value: (line) => line.used, cell: (line) => fmt.number(line.used) },
      { id: "remaining", header: "Remaining", align: "right", value: (line) => line.remaining, cell: (line) => <span className="font-medium">{fmt.number(line.remaining)}</span> },
      { id: "average", header: "Average price", align: "right", value: (line) => Math.round(line.averagePrice * 100) / 100, cell: (line) => fmt.money(line.averagePrice) },
      { id: "value", header: "Total purchase value", align: "right", value: (line) => line.purchaseValue, cell: (line) => fmt.money(line.purchaseValue), footer: (all) => fmt.money(sum(all, (line) => line.purchaseValue)) },
      { id: "level", header: "Level", value: (line) => line.lowProjects, cell: (line) => <LowNote line={line} /> },
      { id: "actions", header: "", cell: (line) => <MaterialActions material={line.material} /> },
    ],
    [fmt],
  );
  return (
    <>
      <PageHeader
        title="Material catalog"
        description="Totals across all projects. Purchase value comes from the linked bills, so it is never counted twice."
        actions={
          <>
            {can("materials", "create") && (
              <Button variant="outline" onClick={() => openModal("material", {})}>
                <Plus /> Add material
              </Button>
            )}
            {can("expenses", "create") && (
              <Button onClick={() => openModal("expense", {})}>
                <ShoppingCart /> Record purchase
              </Button>
            )}
          </>
        }
      />
      <Panel flush>
        <div className="border-b p-3">
          <FilterBar search={values.search} onSearch={(value) => set("search", value)} searchPlaceholder="Search materials" active={active} changed={changed} onReset={reset} actions={can("materials", "export") && <ExportButton filename="materials" columns={columns} rows={rows} />}>
            <FilterSelect label="Category" value={values.category} onChange={(value) => set("category", value)} options={asOptions([...new Set(db.materials.map((item) => item.category))])} className="md:w-48" />
          </FilterBar>
        </div>
        <DataTable
          rows={rows}
          columns={columns}
          rowId={(line) => line.key}
          rowHref={(line) => `/materials/${line.material.id}`}
          initialSort={{ id: "value", desc: true }}
          empty={{ title: "No materials found" }}
          mobile={(line) => (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link href={`/materials/${line.material.id}`} className="font-medium">
                  {line.material.name}
                </Link>
                <p className="num mt-0.5 text-[0.8125rem] text-muted-foreground">
                  {fmt.number(line.remaining)} {line.material.unit.toLowerCase()} left of {fmt.number(line.purchased)}
                </p>
                <div className="mt-1.5">
                  <LowNote line={line} />
                </div>
              </div>
              <div className="flex items-center gap-1">
                <span className="num font-semibold">{fmt.compact(line.purchaseValue)}</span>
                <MaterialActions material={line.material} />
              </div>
            </div>
          )}
        />
      </Panel>
    </>
  );
}

export function PurchasesPage() {
  const { books, can } = useApp();
  return (
    <>
      <PageHeader
        title="Material purchases"
        description="Expenses that brought stock in. These are the same bills you see under Expenses."
        actions={
          can("expenses", "create") && (
            <Button onClick={() => openModal("expense", {})}>
              <ShoppingCart /> Record purchase
            </Button>
          )
        }
      />
      <ExpenseTable bills={books.bills.filter((bill) => bill.materialId)} exportName="material-purchases" />
    </>
  );
}

export function MaterialDetail() {
  const { id } = useParams<{ id: string }>();
  const { books, db, can, fmt } = useApp();
  const router = useRouter();
  const material = books.materials.get(id);
  const line = materialTotals(books).find((item) => item.material.id === id);
  if (!material || !line) return <NotFound what="material" href="/materials" back="Material catalog" />;
  const unit = material.unit.toLowerCase();
  return (
    <>
      <PageHeader
        title={material.name}
        description={`${material.category}, measured in ${unit}. ${material.notes}`}
        actions={
          <>
            {can("materials", "delete") && (
              <Button variant="ghost" onClick={() => confirmDelete(material, () => router.push("/materials"))}>
                <Trash2 /> Delete
              </Button>
            )}
            {can("materials", "edit") && (
              <Button variant="outline" onClick={() => openModal("material", { material })}>
                <Pencil /> Edit
              </Button>
            )}
            {can("expenses", "create") && (
              <Button onClick={() => openModal("expense", { materialId: material.id })}>
                <ShoppingCart /> Record purchase
              </Button>
            )}
          </>
        }
      />
      <FigureStrip
        className="mb-4"
        items={[
          { label: "Purchased", value: `${fmt.number(line.purchased)} ${unit}` },
          { label: "Used", value: `${fmt.number(line.used)} ${unit}` },
          { label: "Remaining", value: `${fmt.number(line.remaining)} ${unit}`, note: line.adjusted ? `After ${fmt.number(line.adjusted)} in corrections` : undefined },
          { label: "Average purchase price", value: fmt.money(line.averagePrice), note: `Per ${unit}` },
          { label: "Total purchase value", value: fmt.money(line.purchaseValue) },
        ]}
      />
      <div className="grid grid-cols-1 gap-4">
        <Panel title="Stock by project" description={`A project is low at ${fmt.number(material.reorderLevel)} ${unit} or less.`} flush>
          <StockTable lines={projectStock(books).filter((item) => item.material.id === id)} />
        </Panel>
        <ExpenseTable bills={books.bills.filter((bill) => bill.materialId === id)} hide={["category"]} exportName={`${material.name}-purchases`} />
        <Panel title="Movement history" flush>
          <MovementTable rows={db.inventory.filter((row) => row.materialId === id)} hideMaterial />
        </Panel>
      </div>
    </>
  );
}
