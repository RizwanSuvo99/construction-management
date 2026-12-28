"use client";

import { HandCoins, PackageMinus, Upload, UserPlus } from "lucide-react";
import { FigureStrip, Panel } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { ActivityTable } from "@/features/activity/activity-page";
import { DocumentTable } from "@/features/documents/documents-page";
import { AddInvestmentButton, InvestmentTable } from "@/features/finance/investments";
import { PaymentList } from "@/features/finance/payment-list";
import { DuesTable } from "@/features/finance/payments-page";
import { MovementTable } from "@/features/materials/movements";
import { StockTable } from "@/features/materials/stock";
import { SupplierTable } from "@/features/suppliers/suppliers-page";
import { EmployeeTable } from "@/features/workforce/people-page";
import { useApp } from "@/hooks/use-app";
import { projectStock, sum } from "@/lib/books";
import { today } from "@/lib/dates";
import { plural } from "@/lib/format";
import { openModal } from "@/store/modal-store";
import { useProject, useProjectBills } from "./workspace";

const Toolbar = ({ title, children }: { title: string; children?: React.ReactNode }) => (
  <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
    <h2 className="text-lg font-semibold">{title}</h2>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
);

export function MaterialsTab() {
  const { db, books, can, fmt } = useApp();
  const { project } = useProject();
  const lines = projectStock(books, project.id);
  const low = lines.filter((line) => line.low).length;
  return (
    <>
      <Toolbar title="Materials on site">
        {can("materials", "create") && !project.archived && (
          <>
            <Button variant="outline" onClick={() => openModal("stock", { type: "adjustment", projectId: project.id })}>
              Adjust stock
            </Button>
            <Button variant="outline" onClick={() => openModal("stock", { type: "usage", projectId: project.id })}>
              <PackageMinus /> Record use
            </Button>
          </>
        )}
      </Toolbar>
      <FigureStrip
        className="mb-4"
        items={[
          { label: "Materials stocked", value: lines.length },
          { label: "Purchase value", value: fmt.compact(sum(lines, (line) => line.purchaseValue)), note: "Already counted in expenses" },
          { label: "Value left in stock", value: fmt.compact(sum(lines, (line) => line.remaining * line.averagePrice)), note: "At average price" },
          { label: "Running low", value: low, tone: low ? "danger" : undefined },
        ]}
      />
      <Panel flush className="mb-4">
        <StockTable lines={lines} hideProject />
      </Panel>
      <Panel title="Movement history" flush>
        <MovementTable rows={db.inventory.filter((row) => row.projectId === project.id)} hideProject />
      </Panel>
    </>
  );
}

export function SuppliersTab() {
  const { db } = useApp();
  const { project } = useProject();
  const bills = useProjectBills();
  const ids = new Set(bills.map((bill) => bill.supplierId));
  return (
    <>
      <Toolbar title={`Suppliers to ${project.name}`} />
      <SupplierTable suppliers={db.suppliers.filter((supplier) => ids.has(supplier.id))} bills={bills} />
    </>
  );
}

export function WorkforceTab() {
  const { db, can, fmt } = useApp();
  const { project } = useProject();
  const people = db.employees.filter((person) => person.projectId === project.id);
  const attendance = db.attendance.filter((row) => row.projectId === project.id && row.date === today());
  const wages = useProjectBills().filter((bill) => bill.payeeType === "laborer");
  return (
    <>
      <Toolbar title="People on this project">
        {can("workforce", "create") && (
          <>
            <Button variant="outline" onClick={() => openModal("wage", { projectId: project.id })}>
              <HandCoins /> Record wages
            </Button>
            <Button onClick={() => openModal("employee", { projectId: project.id })}>
              <UserPlus /> Add employee
            </Button>
          </>
        )}
      </Toolbar>
      <FigureStrip
        className="mb-4"
        items={[
          { label: "Assigned", value: plural(people.length, "person", "people") },
          { label: "Present today", value: attendance.length ? attendance.filter((row) => row.status === "present" || row.status === "half-day").length : "Not marked" },
          { label: "Wages recorded", value: fmt.money(sum(wages, (bill) => bill.amount)), note: "Direct wages, without labor contracts" },
        ]}
      />
      <EmployeeTable people={people} hideProject />
    </>
  );
}

export function PaymentsTab() {
  const { db, can, fmt } = useApp();
  const row = useProject();
  const { project } = row;
  const bills = useProjectBills();
  const ids = new Set(bills.map((bill) => bill.id));
  return (
    <div className="grid grid-cols-1 gap-4">
      <FigureStrip
        items={[
          { label: "Invested", value: fmt.money(row.invested) },
          { label: "Paid", value: fmt.money(row.paid), note: `Of ${fmt.money(row.spent)} billed` },
          { label: "Outstanding", value: fmt.money(row.outstanding) },
          { label: "Available funds", value: fmt.money(row.available), note: "Invested minus paid", tone: row.available < 0 ? "danger" : undefined },
        ]}
      />
      <Panel
        title="Bills and dues"
        flush
        action={
          can("finance", "create") && (
            <Button variant="outline" size="sm" onClick={() => openModal("payment", {})}>
              <HandCoins /> Record payment
            </Button>
          )
        }
      >
        <DuesTable bills={bills} hideProject exportName={`${project.code}-dues`} />
      </Panel>
      <Panel title="Payment history" flush>
        <PaymentList payments={db.payments.filter((payment) => ids.has(payment.expenseId))} withBill />
      </Panel>
      <div>
        <Toolbar title="Investments in this project">
          <AddInvestmentButton projectId={project.id} />
        </Toolbar>
        <InvestmentTable items={db.investments.filter((item) => item.projectId === project.id)} projectId={project.id} />
      </div>
    </div>
  );
}

export function DocumentsTab() {
  const { can } = useApp();
  const { project } = useProject();
  return (
    <>
      <Toolbar title="Project documents">
        {can("documents", "create") && (
          <Button onClick={() => openModal("document", { projectId: project.id })}>
            <Upload /> Upload document
          </Button>
        )}
      </Toolbar>
      <DocumentTable projectId={project.id} />
    </>
  );
}

export function ActivityTab() {
  const { db } = useApp();
  const { project } = useProject();
  return (
    <>
      <Toolbar title="Activity history" />
      <ActivityTable entries={db.activity.filter((entry) => entry.projectId === project.id)} hideProject />
    </>
  );
}
