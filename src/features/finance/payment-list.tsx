"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { confirm } from "@/components/shared/confirm";
import { type Column, DataTable } from "@/components/shared/data-table";
import { RowActions } from "@/components/shared/row-actions";
import { useApp } from "@/hooks/use-app";
import { type Bill, sum } from "@/lib/books";
import { financeService } from "@/services";
import type { Payment } from "@/types";

type Row = Payment & { bill?: Bill };

function PaymentActions({ payment }: { payment: Row }) {
  const { can, fmt } = useApp();
  return (
    <RowActions
      label={payment.number}
      actions={[
        {
          label: "Delete payment",
          icon: Trash2,
          destructive: true,
          hidden: !can("finance", "delete"),
          onSelect: () =>
            confirm({
              title: `Delete ${payment.number}?`,
              description: `${fmt.money(payment.amount)} goes back to the amount due on this bill, and to available funds.`,
              confirmLabel: "Delete payment",
              success: "Payment deleted",
              action: () => financeService.removePayment(payment.id),
            }),
        },
      ]}
    />
  );
}

/** Payments, newest first. `withBill` names the bill each one settled. */
export function PaymentList({ payments, withBill }: { payments: Payment[]; withBill?: boolean }) {
  const { books, fmt } = useApp();
  const rows = useMemo<Row[]>(() => payments.map((payment) => ({ ...payment, bill: books.billById.get(payment.expenseId) })), [payments, books]);
  const columns = useMemo<Column<Row>[]>(() => {
    const list: (Column<Row> | false)[] = [
      { id: "number", header: "Payment", value: (row) => row.number, cell: (row) => <span className="num font-medium">{row.number}</span>, footer: () => "Total" },
      !!withBill && {
        id: "bill",
        header: "Bill",
        value: (row) => row.bill?.title ?? "",
        cell: (row) => (
          <span className="block min-w-44">
            <Link href={`/expenses/${row.expenseId}`} className="underline-offset-3 hover:underline">
              {row.bill?.title}
            </Link>
            <span className="block text-xs text-muted-foreground">{row.bill?.payee}</span>
          </span>
        ),
      },
      !!withBill && { id: "project", header: "Project", value: (row) => row.bill?.project.name ?? "" },
      { id: "date", header: "Date", value: (row) => row.date, cell: (row) => <span className="num whitespace-nowrap">{fmt.date(row.date)}</span> },
      { id: "method", header: "Method", value: (row) => row.method },
      { id: "reference", header: "Reference", value: (row) => row.reference, cell: (row) => <span className="num">{row.reference}</span> },
      { id: "amount", header: "Amount", align: "right", value: (row) => row.amount, cell: (row) => <span className="font-medium">{fmt.money(row.amount)}</span>, footer: (all) => fmt.money(sum(all, (row) => row.amount)) },
      { id: "actions", header: "", cell: (row) => <PaymentActions payment={row} /> },
    ];
    return list.filter((column) => column !== false);
  }, [fmt, withBill]);
  return (
    <DataTable
      rows={rows}
      columns={columns}
      rowId={(row) => row.id}
      initialSort={{ id: "date", desc: true }}
      empty={{ title: "No payments yet", description: "Payments recorded against a bill appear here." }}
      mobile={(row) => (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {withBill ? (
              <Link href={`/expenses/${row.expenseId}`} className="font-medium">
                {row.bill?.title}
              </Link>
            ) : (
              <span className="num font-medium">{row.number}</span>
            )}
            {withBill && <p className="text-[0.8125rem] text-muted-foreground">{row.bill?.payee}</p>}
            <p className="num mt-0.5 text-xs text-muted-foreground">
              {fmt.date(row.date)}, {row.method}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <span className="num font-semibold">{fmt.money(row.amount)}</span>
            <PaymentActions payment={row} />
          </div>
        </div>
      )}
    />
  );
}
