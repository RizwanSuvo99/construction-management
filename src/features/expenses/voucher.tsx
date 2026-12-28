"use client";

import { FileLink } from "@/components/shared/file-preview";
import { useApp } from "@/hooks/use-app";
import type { Bill } from "@/lib/books";
import type { Formatters } from "@/lib/format";

export const voucherDetails = (bill: Bill, fmt: Formatters): [string, string][] => [
  ["Voucher", bill.voucherNumber || "Not numbered"],
  ["Date", fmt.date(bill.date)],
  ["Project", bill.project.name],
  ["Paid to", bill.payee],
  ["Amount", fmt.money(bill.amount)],
];

/** A voucher laid out from the bill, for entries without a scan. */
export function VoucherSheet({ bill }: { bill: Bill }) {
  const { settings, books, fmt } = useApp();
  const supplier = bill.supplierId ? books.suppliers.get(bill.supplierId) : undefined;
  return (
    <div className="text-[0.8125rem]">
      <div className="flex flex-wrap justify-between gap-4 border-b-2 border-[#232826] pb-3">
        <div>
          <p className="text-base font-semibold">{bill.payee}</p>
          {supplier && (
            <p className="text-muted-foreground">
              {supplier.address}
              <br />
              {supplier.phone}
            </p>
          )}
        </div>
        <dl className="num grid grid-cols-[auto_auto] gap-x-4 self-end">
          <dt className="text-muted-foreground">Voucher</dt>
          <dd>{bill.voucherNumber || "Not numbered"}</dd>
          <dt className="text-muted-foreground">Date</dt>
          <dd>{fmt.date(bill.date)}</dd>
        </dl>
      </div>
      <p className="mt-3 text-muted-foreground">Billed to</p>
      <p>
        {settings.company.name}, {bill.project.name}
      </p>
      <table className="num mt-4 w-full">
        <thead>
          <tr className="border-b text-left text-muted-foreground">
            <th className="py-1.5 font-medium">Item</th>
            <th className="py-1.5 text-right font-medium">Quantity</th>
            <th className="py-1.5 text-right font-medium">Rate</th>
            <th className="py-1.5 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b align-top">
            <td className="py-2 pr-3">{bill.itemName || bill.title}</td>
            <td className="py-2 pr-3 text-right whitespace-nowrap">
              {fmt.number(bill.quantity)} {bill.unit.toLowerCase()}
            </td>
            <td className="py-2 pr-3 text-right whitespace-nowrap">{fmt.money(bill.unitPrice)}</td>
            <td className="py-2 text-right whitespace-nowrap">{fmt.money(bill.amount)}</td>
          </tr>
        </tbody>
      </table>
      <dl className="num mt-3 ml-auto grid w-52 grid-cols-2 gap-y-1">
        <dt className="font-semibold">Total</dt>
        <dd className="text-right font-semibold">{fmt.money(bill.amount)}</dd>
        <dt className="text-muted-foreground">Paid</dt>
        <dd className="text-right">{fmt.money(bill.paid)}</dd>
        <dt className="text-muted-foreground">Due</dt>
        <dd className="text-right">{fmt.money(bill.due)}</dd>
      </dl>
    </div>
  );
}

export function VoucherLink({ bill, compact }: { bill: Bill; compact?: boolean }) {
  const { fmt } = useApp();
  if (!bill.voucher) return <span className="text-muted-foreground">None</span>;
  return <FileLink compact={compact} file={bill.voucher} title={`Voucher for ${bill.title}`} details={voucherDetails(bill, fmt)} sheet={<VoucherSheet bill={bill} />} />;
}
