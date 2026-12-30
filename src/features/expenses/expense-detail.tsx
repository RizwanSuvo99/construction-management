"use client";

import { Download, HandCoins, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CategoryIcon } from "@/components/shared/category-icon";
import { FileLink, FileSurface } from "@/components/shared/file-preview";
import { NotFound } from "@/components/shared/not-found";
import { DetailList, FigureStrip, PageHeader, Panel } from "@/components/shared/page";
import { BillStatusBadge } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { PaymentList } from "@/features/finance/payment-list";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { unitName } from "@/lib/format";
import { downloadAttachment } from "@/lib/files";
import { openModal } from "@/store/modal-store";
import { confirmDeleteExpense } from "./expense-table";
import { t } from "@/i18n";
import { VoucherSheet, voucherDetails } from "./voucher";

export function ExpenseDetail() {
  const { id } = useParams<{ id: string }>();
  const { books, can, fmt } = useApp();
  const { pending, run } = useAction();
  const router = useRouter();
  const bill = books.billById.get(id);
  if (!bill) return <NotFound what={t("expense")} href="/expenses" back={t("All expenses")} />;

  const payments = books.paymentsByBill.get(bill.id) ?? [];
  const parent = bill.category.id === bill.root.id ? "" : `${bill.root.name}: `;

  const { voucher } = bill;
  return (
    <>
      <PageHeader
        title={bill.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="num">{bill.number}</span> <BillStatusBadge bill={bill} />
          </span>
        }
        actions={
          <>
            {can("expenses", "delete") && (
              <Button variant="ghost" onClick={() => confirmDeleteExpense(bill, () => router.push("/expenses"))}>
                <Trash2 />{" "}{t("Delete")}
              </Button>
            )}
            {can("expenses", "edit") && (
              <Button variant="outline" onClick={() => openModal("expense", { expense: bill })}>
                <Pencil />{" "}{t("Edit")}
              </Button>
            )}
            {bill.due > 0 && can("finance", "create") && (
              <Button onClick={() => openModal("payment", { billId: bill.id })}>
                <HandCoins />{" "}{t("Record payment")}
              </Button>
            )}
          </>
        }
      />
      <FigureStrip
        className="mb-4"
        items={[
          { label: t("Total amount"), value: fmt.money(bill.amount), note: `${fmt.number(bill.quantity)} ${unitName(bill.unit)} × ${fmt.money(bill.unitPrice)}` },
          { label: t("Paid"), value: fmt.money(bill.paid) },
          { label: t("Due"), value: fmt.money(bill.due), tone: bill.overdue ? "danger" : undefined },
          { label: t("Payment due by"), value: bill.due === 0 ? t("Settled") : fmt.date(bill.dueDate) },
        ]}
      />
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[1fr_minmax(0,30rem)]">
        <div className="grid min-w-0 gap-4">
          <Panel title={t("Bill details")}>
            <DetailList
              columns={3}
              items={[
                { label: t("Project"), value: <Link className="text-primary underline-offset-3 hover:underline" href={`/projects/${bill.projectId}`}>{bill.project.name}</Link> },
                {
                  label: t("Category"),
                  value: (
                    <Link href={`/projects/${bill.projectId}/expenses/${bill.root.id}`} className="inline-flex items-center gap-2 text-primary underline-offset-3 hover:underline">
                      <CategoryIcon icon={bill.category.icon} color={bill.category.color} className="size-5" /> {parent}
                      {bill.category.name}
                    </Link>
                  ),
                },
                { label: t("Paid to"), value: bill.supplierId ? <Link className="text-primary underline-offset-3 hover:underline" href={`/suppliers/${bill.supplierId}`}>{bill.payee}</Link> : bill.payee },
                { label: t("Expense date"), value: fmt.date(bill.date) },
                { label: t("Voucher number"), value: bill.voucherNumber || t("Not numbered") },
                { label: t("Item"), value: bill.itemName || t("Not specified") },
                ...(bill.materialId ? [{ label: t("Added to stock"), value: t("{0} {1} of {2}", fmt.number(bill.quantity), unitName(bill.unit), books.materials.get(bill.materialId)?.name ?? t("material")) }] : []),
                ...(bill.description ? [{ label: t("Description"), value: bill.description }] : []),
                ...(bill.notes ? [{ label: t("Notes"), value: bill.notes }] : []),
              ]}
            />
          </Panel>
          <Panel title={t("Payment history")} flush>
            <PaymentList payments={payments} />
          </Panel>
          {bill.images.length > 0 && (
            <Panel title={t("Additional images")}>
              <ul className="grid gap-2">
                {bill.images.map((image) => (
                  <li key={image.id}>
                    <FileLink file={image} title={image.name} details={voucherDetails(bill, fmt)} />
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
        <Panel
          title={t("Voucher")}
          description={bill.voucher?.name}
          action={
            voucher && (
              <Button variant="outline" size="sm" disabled={pending} onClick={() => void run(() => downloadAttachment(voucher, voucherDetails(bill, fmt)))}>
                <Download />{" "}{t("Download")}
              </Button>
            )
          }
        >
          {bill.voucher ? <FileSurface file={bill.voucher} title={bill.title} details={voucherDetails(bill, fmt)} sheet={<VoucherSheet bill={bill} />} /> : <p className="text-muted-foreground">{t("No voucher is attached. Edit the expense to add one.")}</p>}
        </Panel>
      </div>
    </>
  );
}
