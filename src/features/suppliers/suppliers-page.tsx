"use client";

import { Mail, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo } from "react";
import { RankedBars } from "@/components/charts/charts";
import { asOptions } from "@/components/forms/fields";
import { confirm } from "@/components/shared/confirm";
import { type Column, DataTable, ExportButton } from "@/components/shared/data-table";
import { FilterBar, FilterSelect } from "@/components/shared/filter-bar";
import { NotFound } from "@/components/shared/not-found";
import { DetailList, FigureStrip, PageHeader, Panel } from "@/components/shared/page";
import { RowActions } from "@/components/shared/row-actions";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AddExpenseButton, ExpenseTable } from "@/features/expenses/expense-table";
import { VoucherLink } from "@/features/expenses/voucher";
import { PaymentList } from "@/features/finance/payment-list";
import { useApp } from "@/hooks/use-app";
import { matches, useFilters } from "@/hooks/use-filters";
import { type Bill, groupBy, sum } from "@/lib/books";
import { plural } from "@/lib/format";
import { supplierService } from "@/services";
import { openModal } from "@/store/modal-store";
import type { Supplier } from "@/types";

interface SupplierRow {
  supplier: Supplier;
  bills: number;
  projects: number;
  purchased: number;
  paid: number;
  due: number;
  overdue: boolean;
}

const confirmDelete = (supplier: Supplier, onDone?: () => void) =>
  confirm({ title: `Delete ${supplier.company}?`, description: "Only a supplier without bills can be deleted.", confirmLabel: "Delete supplier", success: "Supplier deleted", action: () => supplierService.remove(supplier.id), onDone });

function SupplierActions({ supplier }: { supplier: Supplier }) {
  const { can } = useApp();
  return (
    <RowActions
      label={supplier.company}
      actions={[
        { label: "Add expense", icon: Plus, onSelect: () => openModal("expense", { supplierId: supplier.id }), hidden: !can("expenses", "create") },
        { label: "Edit", icon: Pencil, onSelect: () => openModal("supplier", { supplier }), hidden: !can("suppliers", "edit") },
        { label: "Delete", icon: Trash2, destructive: true, onSelect: () => confirmDelete(supplier), hidden: !can("suppliers", "delete") },
      ]}
    />
  );
}

/** Suppliers with totals from the bills given, so a project tab counts only its own. */
export function SupplierTable({ suppliers, bills }: { suppliers: Supplier[]; bills: Bill[] }) {
  const { can, fmt } = useApp();
  const { values, set, reset, active, changed } = useFilters({ search: "", type: "", balance: "" });
  const bySupplier = groupBy(bills.filter((bill) => bill.supplierId), (bill) => bill.supplierId ?? "");
  const all = suppliers.map((supplier): SupplierRow => {
    const own = bySupplier.get(supplier.id) ?? [];
    return {
      supplier,
      bills: own.length,
      projects: new Set(own.map((bill) => bill.projectId)).size,
      purchased: sum(own, (bill) => bill.amount),
      paid: sum(own, (bill) => bill.paid),
      due: sum(own, (bill) => bill.due),
      overdue: own.some((bill) => bill.overdue),
    };
  });
  const rows = all.filter(
    ({ supplier, due }) =>
      matches(values.search, supplier.company, supplier.name, supplier.phone, supplier.address, supplier.contactPerson) &&
      (!values.type || supplier.businessType === values.type) &&
      (!values.balance || (values.balance === "owed" ? due > 0 : due === 0)),
  );
  const columns = useMemo<Column<SupplierRow>[]>(
    () => [
      { id: "company", header: "Supplier", value: (row) => row.supplier.company, cell: (row) => (<span className="block min-w-44"><Link href={`/suppliers/${row.supplier.id}`} className="font-medium underline-offset-3 hover:underline">{row.supplier.company}</Link><span className="block text-xs text-muted-foreground">{row.supplier.name}</span></span>), footer: () => "Total" },
      { id: "type", header: "Business type", value: (row) => row.supplier.businessType },
      { id: "phone", header: "Phone", value: (row) => row.supplier.phone, cell: (row) => <a href={`tel:${row.supplier.phone}`} className="num whitespace-nowrap underline-offset-3 hover:underline">{row.supplier.phone}</a> },
      { id: "projects", header: "Projects", align: "right", value: (row) => row.projects },
      { id: "bills", header: "Bills", align: "right", value: (row) => row.bills, footer: (list) => sum(list, (row) => row.bills) },
      { id: "purchased", header: "Purchased", align: "right", value: (row) => row.purchased, cell: (row) => fmt.money(row.purchased), footer: (list) => fmt.money(sum(list, (row) => row.purchased)) },
      { id: "paid", header: "Paid", align: "right", value: (row) => row.paid, cell: (row) => fmt.money(row.paid), footer: (list) => fmt.money(sum(list, (row) => row.paid)) },
      { id: "due", header: "Outstanding", align: "right", value: (row) => row.due, cell: (row) => <span className={row.overdue ? "font-medium text-danger" : "font-medium"}>{fmt.money(row.due)}</span>, footer: (list) => fmt.money(sum(list, (row) => row.due)) },
      { id: "actions", header: "", cell: (row) => <SupplierActions supplier={row.supplier} /> },
    ],
    [fmt],
  );
  return (
    <Panel flush>
      <div className="border-b p-3">
        <FilterBar search={values.search} onSearch={(value) => set("search", value)} searchPlaceholder="Search suppliers" active={active} changed={changed} onReset={reset} actions={can("suppliers", "export") && <ExportButton filename="suppliers" columns={columns} rows={rows} />}>
          <FilterSelect label="Business" value={values.type} onChange={(value) => set("type", value)} options={asOptions([...new Set(suppliers.map((item) => item.businessType))].sort())} className="md:w-44" />
          <FilterSelect label="Balance" value={values.balance} onChange={(value) => set("balance", value)} options={[{ value: "owed", label: "Money owed" }, { value: "settled", label: "Settled" }]} />
        </FilterBar>
      </div>
      <DataTable
        rows={rows}
        columns={columns}
        rowId={(row) => row.supplier.id}
        rowHref={(row) => `/suppliers/${row.supplier.id}`}
        initialSort={{ id: "purchased", desc: true }}
        empty={{ title: suppliers.length ? "No suppliers match these filters" : "No suppliers yet", description: suppliers.length ? "Clear a filter to see more." : "Suppliers appear once a bill names them." }}
        mobile={(row) => (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Link href={`/suppliers/${row.supplier.id}`} className="font-medium">
                {row.supplier.company}
              </Link>
              <p className="text-[0.8125rem] text-muted-foreground">{row.supplier.businessType}</p>
              <a href={`tel:${row.supplier.phone}`} className="num mt-1 inline-flex items-center gap-1.5 py-1 text-[0.8125rem] text-primary">
                <Phone className="size-3.5" aria-hidden /> {row.supplier.phone}
              </a>
            </div>
            <div className="flex items-start gap-1">
              <div className="num text-right">
                <p className="font-semibold">{fmt.compact(row.purchased)}</p>
                <p className={row.overdue ? "text-xs text-danger" : "text-xs text-muted-foreground"}>{row.due ? `${fmt.compact(row.due)} due` : "Settled"}</p>
              </div>
              <SupplierActions supplier={row.supplier} />
            </div>
          </div>
        )}
      />
    </Panel>
  );
}

export function SuppliersPage() {
  const { db, books, can } = useApp();
  return (
    <>
      <PageHeader
        title="Suppliers"
        description="Who you buy from, how much, and what is still owed."
        actions={
          can("suppliers", "create") && (
            <Button onClick={() => openModal("supplier", {})}>
              <Plus /> Add supplier
            </Button>
          )
        }
      />
      <SupplierTable suppliers={db.suppliers} bills={books.bills} />
    </>
  );
}

export function SupplierDetail() {
  const { id } = useParams<{ id: string }>();
  const { books, db, can, fmt } = useApp();
  const router = useRouter();
  const supplier = books.suppliers.get(id);
  if (!supplier) return <NotFound what="supplier" href="/suppliers" back="All suppliers" />;
  const bills = books.bills.filter((bill) => bill.supplierId === id);
  const ids = new Set(bills.map((bill) => bill.id));
  const vouchers = bills.filter((bill) => bill.voucher);
  const byProject = [...groupBy(bills, (bill) => bill.projectId).values()].map((group) => ({ id: group[0].projectId, label: group[0].project.name, value: sum(group, (bill) => bill.amount) })).sort((a, b) => b.value - a.value);
  const materials = [...groupBy(bills, (bill) => bill.itemName || bill.root.name).entries()].map(([name, group]) => {
    const units = new Set(group.map((bill) => bill.unit));
    return { id: name, label: name, value: sum(group, (bill) => bill.amount), note: units.size === 1 ? `${fmt.number(sum(group, (bill) => bill.quantity))} ${group[0].unit.toLowerCase()}` : plural(group.length, "bill") };
  });

  return (
    <>
      <PageHeader
        title={supplier.company}
        description={supplier.businessType}
        actions={
          <>
            {can("suppliers", "delete") && (
              <Button variant="ghost" onClick={() => confirmDelete(supplier, () => router.push("/suppliers"))}>
                <Trash2 /> Delete
              </Button>
            )}
            {can("suppliers", "edit") && (
              <Button variant="outline" onClick={() => openModal("supplier", { supplier })}>
                <Pencil /> Edit
              </Button>
            )}
            <AddExpenseButton supplierId={id} />
          </>
        }
      />
      <FigureStrip
        className="mb-4"
        items={[
          { label: "Total purchase amount", value: fmt.money(sum(bills, (bill) => bill.amount)), note: plural(bills.length, "bill") },
          { label: "Total paid", value: fmt.money(sum(bills, (bill) => bill.paid)) },
          { label: "Outstanding balance", value: fmt.money(sum(bills, (bill) => bill.due)), tone: bills.some((bill) => bill.overdue) ? "danger" : undefined },
          { label: "Associated projects", value: byProject.length },
        ]}
      />
      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel title="Contact">
          <DetailList
            items={[
              { label: "Owner", value: supplier.name },
              { label: "Contact person", value: supplier.contactPerson || "Not specified" },
              { label: "Phone", value: <a href={`tel:${supplier.phone}`} className="num inline-flex items-center gap-1.5 text-primary underline-offset-3 hover:underline"><Phone className="size-3.5" aria-hidden />{supplier.phone}</a> },
              { label: "Email", value: supplier.email ? <a href={`mailto:${supplier.email}`} className="inline-flex items-center gap-1.5 text-primary underline-offset-3 hover:underline"><Mail className="size-3.5" aria-hidden />{supplier.email}</a> : "Not given" },
              { label: "Address", value: supplier.address },
              ...(supplier.notes ? [{ label: "Notes", value: supplier.notes }] : []),
            ]}
          />
        </Panel>
        <Panel title="Associated projects">
          {byProject.length ? (
            <RankedBars items={byProject.map((item) => ({ ...item, display: fmt.compact(item.value) }))} render={(item, content) => <Link href={`/projects/${item.id}/suppliers`} className="block rounded-sm hover:bg-accent/45 focus-visible:ring-2 focus-visible:ring-ring">{content}</Link>} />
          ) : (
            <p className="text-muted-foreground">No purchases yet.</p>
          )}
        </Panel>
        <Panel title="Purchased materials">
          {materials.length ? <RankedBars items={materials.sort((a, b) => b.value - a.value).map((item) => ({ ...item, display: fmt.compact(item.value) }))} /> : <p className="text-muted-foreground">No purchases yet.</p>}
        </Panel>
      </div>
      <Tabs defaultValue="purchases">
        <TabsList>
          <TabsTrigger value="purchases">Purchase history</TabsTrigger>
          <TabsTrigger value="payments">Payment history</TabsTrigger>
          <TabsTrigger value="vouchers">Vouchers ({vouchers.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="purchases">
          <ExpenseTable bills={bills} hide={["supplier"]} detailed exportName={`${supplier.company}-purchases`} addProps={{ supplierId: id }} />
        </TabsContent>
        <TabsContent value="payments">
          <Panel flush>
            <PaymentList payments={db.payments.filter((payment) => ids.has(payment.expenseId))} withBill />
          </Panel>
        </TabsContent>
        <TabsContent value="vouchers">
          <Panel>
            {vouchers.length ? (
              <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
                {vouchers.map((bill) => (
                  <li key={bill.id} className="min-w-0">
                    <VoucherLink bill={bill} />
                    <p className="num text-xs text-muted-foreground">
                      {bill.title}, {fmt.date(bill.date)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">No vouchers attached yet.</p>
            )}
          </Panel>
        </TabsContent>
      </Tabs>
    </>
  );
}
