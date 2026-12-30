"use client";

import { Download, Eye, FileText, Pencil, ReceiptText, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { asOptions } from "@/components/forms/fields";
import { confirm } from "@/components/shared/confirm";
import { type Column, DataTable, ExportButton } from "@/components/shared/data-table";
import { FilePreviewDialog } from "@/components/shared/file-preview";
import { FilterBar, FilterSelect, PeriodFilter, usePeriod } from "@/components/shared/filter-bar";
import { PageHeader, Panel } from "@/components/shared/page";
import { RowActions } from "@/components/shared/row-actions";
import { Button } from "@/components/ui/button";
import { DOCUMENT_TYPES } from "@/config/constants";
import { VoucherSheet, voucherDetails } from "@/features/expenses/voucher";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { matches, useFilters } from "@/hooks/use-filters";
import { useOptions } from "@/hooks/use-options";
import type { Bill } from "@/lib/books";
import { inRange } from "@/lib/dates";
import { downloadAttachment } from "@/lib/files";
import { fileSize } from "@/lib/format";
import { documentService } from "@/services";
import { openModal } from "@/store/modal-store";
import { t } from "@/i18n";
import type { Attachment, DocumentType, ProjectDocument } from "@/types";

/** An uploaded document, or a file that already lives on a bill or investment. */
interface FileRow {
  id: string;
  title: string;
  type: DocumentType;
  projectId: string;
  file: Attachment;
  date: string;
  by: string;
  notes: string;
  document?: ProjectDocument;
  bill?: Bill;
}

function useFileRows(projectId?: string): FileRow[] {
  const { db, books, can } = useApp();
  return useMemo(() => {
    const rows: FileRow[] = db.documents.map((item) => ({ id: item.id, title: item.title, type: item.type, projectId: item.projectId, file: item.file, date: item.uploadedAt, by: books.users.get(item.uploadedBy)?.name ?? t("Former user"), notes: item.notes, document: item }));
    if (can("expenses", "view")) {
      for (const bill of books.bills) {
        if (bill.voucher) rows.push({ id: `voucher-${bill.id}`, title: t("Voucher {0}, {1}", bill.voucherNumber || bill.number, bill.title), type: "Purchase Voucher", projectId: bill.projectId, file: bill.voucher, date: bill.date, by: t("Attached to bill"), notes: "", bill });
      }
    }
    if (can("finance", "view")) {
      for (const item of db.investments) {
        if (item.document) rows.push({ id: `investment-${item.id}`, title: `${item.number}, ${item.source}`, type: "Payment Receipt", projectId: item.projectId, file: item.document, date: item.date, by: t("Attached to investment"), notes: "" });
      }
    }
    return projectId ? rows.filter((row) => row.projectId === projectId) : rows;
  }, [db, books, can, projectId]);
}

export function DocumentTable({ projectId }: { projectId?: string }) {
  const { books, can, fmt } = useApp();
  const { run } = useAction();
  const options = useOptions();
  const all = useFileRows(projectId);
  const [preview, setPreview] = useState<FileRow | null>(null);
  const { values, set, reset, active, changed } = useFilters({ search: "", type: "", project: "" });
  const period = usePeriod("all");
  const rows = all.filter(
    (row) =>
      matches(values.search, row.title, row.file.name, row.type, books.projects.get(row.projectId)?.name) &&
      (!values.type || row.type === values.type) &&
      (!values.project || row.projectId === values.project) &&
      inRange(row.date, period.range),
  );
  const detailsOf = (row: FileRow): [string, string][] =>
    row.bill
      ? voucherDetails(row.bill, fmt)
      : [
          [t("Category"), t(row.type)],
          [t("Project"), books.projects.get(row.projectId)?.name ?? ""],
          [t("Uploaded"), fmt.date(row.date)],
          [t("Uploaded by"), row.by],
          ...(row.notes ? ([[t("Notes"), row.notes]] as [string, string][]) : []),
        ];

  const actions = (row: FileRow) => (
    <RowActions
      label={row.title}
      actions={[
        { label: t("Preview"), icon: Eye, onSelect: () => setPreview(row) },
        { label: t("Download"), icon: Download, onSelect: () => void run(() => downloadAttachment(row.file, detailsOf(row))) },
        { label: t("Open bill"), icon: ReceiptText, href: `/expenses/${row.bill?.id}`, hidden: !row.bill },
        { label: t("Edit"), icon: Pencil, onSelect: () => openModal("document", { document: row.document }), hidden: !row.document || !can("documents", "edit") },
        {
          label: t("Delete"),
          icon: Trash2,
          destructive: true,
          hidden: !row.document || !can("documents", "delete"),
          onSelect: () => confirm({ title: t("Delete “{0}”?", row.title), description: t("The file and its details are removed. This cannot be undone."), confirmLabel: t("Delete document"), success: t("Document deleted"), action: () => documentService.remove(row.id) }),
        },
      ]}
    />
  );
  const open = (row: FileRow) => (
    <button type="button" onClick={() => setPreview(row)} className="text-left font-medium underline-offset-3 outline-none hover:underline focus-visible:underline">
      {row.title}
    </button>
  );

  const columns: Column<FileRow>[] = [
    { id: "title", header: t("Document"), value: (row) => row.title, cell: (row) => (<span className="flex min-w-56 items-start gap-2.5"><FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden /><span className="min-w-0">{open(row)}<span className="num block text-xs text-muted-foreground">{row.file.name}, {fileSize(row.file.size)}</span></span></span>) },
    { id: "type", header: t("Category"), value: (row) => row.type },
    ...(projectId ? [] : [{ id: "project", header: t("Project"), value: (row: FileRow) => books.projects.get(row.projectId)?.name ?? "", cell: (row: FileRow) => <Link href={`/projects/${row.projectId}/documents`} className="underline-offset-3 hover:underline">{books.projects.get(row.projectId)?.name}</Link> }]),
    { id: "date", header: t("Upload date"), value: (row) => row.date, cell: (row) => <span className="num whitespace-nowrap">{fmt.date(row.date)}</span> },
    { id: "by", header: t("Uploaded by"), value: (row) => row.by },
    { id: "actions", header: "", cell: actions },
  ];

  return (
    <Panel flush>
      <div className="border-b p-3">
        <FilterBar search={values.search} onSearch={(value) => set("search", value)} searchPlaceholder={t("Search documents")} active={active + (period.changed ? 1 : 0)} changed={changed || period.changed} onReset={() => { reset(); period.reset(); }} actions={can("documents", "export") && <ExportButton filename="documents" columns={columns} rows={rows} />}>
          <FilterSelect label={t("Category")} value={values.type} onChange={(value) => set("type", value)} options={asOptions(DOCUMENT_TYPES)} className="md:w-48" />
          {!projectId && <FilterSelect label={t("Project")} value={values.project} onChange={(value) => set("project", value)} options={options.projects} />}
          <PeriodFilter state={period.state} onChange={period.setState} />
        </FilterBar>
      </div>
      <DataTable
        rows={rows}
        columns={columns}
        rowId={(row) => row.id}
        initialSort={{ id: "date", desc: true }}
        empty={{ title: all.length ? t("No documents match these filters") : t("No documents yet"), description: all.length ? t("Clear a filter or widen the dates.") : t("Upload deeds, approvals, drawings and agreements here.") }}
        mobile={(row) => (
          <div className="flex items-start gap-3">
            <FileText className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
            <div className="min-w-0 flex-1">
              {open(row)}
              <p className="text-[0.8125rem] text-muted-foreground">{t(row.type)}</p>
              <p className="num text-xs text-muted-foreground">
                {fmt.date(row.date)}, {fileSize(row.file.size)}
              </p>
            </div>
            {actions(row)}
          </div>
        )}
      />
      {preview && <FilePreviewDialog open onOpenChange={() => setPreview(null)} file={preview.file} title={preview.title} details={detailsOf(preview)} sheet={preview.bill && <VoucherSheet bill={preview.bill} />} />}
    </Panel>
  );
}

export function DocumentsPage() {
  const { can } = useApp();
  return (
    <>
      <PageHeader
        title={t("Documents")}
        description={t("Deeds, approvals, drawings and agreements, together with the vouchers attached to bills.")}
        actions={
          can("documents", "create") && (
            <Button onClick={() => openModal("document", {})}>
              <Upload />{" "}{t("Upload document")}
            </Button>
          )
        }
      />
      <DocumentTable />
    </>
  );
}
