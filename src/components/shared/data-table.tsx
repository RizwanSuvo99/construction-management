"use client";

import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
  type VisibilityState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Columns3, Download } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { type CsvValue, downloadCsv } from "@/lib/csv";
import { cn } from "@/lib/utils";
import { digits, t } from "@/i18n";
import { EmptyState } from "./page";

export interface Column<T> {
  id: string;
  header: string;
  /** Raw value, used for sorting and export. Columns without one do neither. */
  value?: (row: T) => CsvValue;
  /** Defaults to the raw value. */
  cell?: (row: T) => React.ReactNode;
  align?: "right";
  className?: string;
  /** Total or note in the table foot, computed from every filtered row. */
  footer?: (rows: T[]) => React.ReactNode;
  /** Starts hidden; can be turned on from the Columns menu. */
  hidden?: boolean;
}

const translated = (value: CsvValue) => (typeof value === "string" ? t(value) : value);
const localNumber = (content: React.ReactNode) => (typeof content === "number" ? digits(content) : content);

/** What a cell shows: its own rendering, or the raw value in the current language. */
export function cellContent<T>(column: Column<T>, row: T): React.ReactNode {
  return localNumber(column.cell ? column.cell(row) : translated(column.value?.(row) ?? ""));
}

export function exportTable<T>(filename: string, columns: Column<T>[], rows: T[]) {
  const usable = columns.filter((column) => column.value);
  downloadCsv(
    filename,
    usable.map((column) => column.header),
    rows.map((row) => usable.map((column) => translated(column.value?.(row) ?? ""))),
  );
}

export function ExportButton<T>({ filename, columns, rows }: { filename: string; columns: Column<T>[]; rows: T[] }) {
  return (
    <Button variant="outline" disabled={!rows.length} onClick={() => exportTable(filename, columns, rows)}>
      <Download />{" "}{t("Export CSV")}
    </Button>
  );
}

interface DataTableProps<T> {
  rows: T[];
  columns: Column<T>[];
  rowId: (row: T) => string;
  /** Where a click on the row goes. The first cell should hold a real link to the same place. */
  rowHref?: (row: T) => string;
  /** Card shown instead of a table row on phones. */
  mobile: (row: T) => React.ReactNode;
  initialSort?: { id: string; desc: boolean };
  pageSize?: number;
  empty?: { title: string; description?: string; action?: React.ReactNode };
  columnMenu?: boolean;
}

const SIZES = [10, 15, 25, 50, 100];

export function DataTable<T>({ rows, columns, rowId, rowHref, mobile, initialSort, pageSize = 15, empty, columnMenu }: DataTableProps<T>) {
  const router = useRouter();
  const [sorting, setSorting] = useState<SortingState>(initialSort ? [initialSort] : []);
  const [visibility, setVisibility] = useState<VisibilityState>(() => Object.fromEntries(columns.filter((column) => column.hidden).map((column) => [column.id, false])));
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize });

  const definitions = useMemo<ColumnDef<T, CsvValue>[]>(
    () =>
      columns.map((column) => ({
        id: column.id,
        header: column.header,
        accessorFn: (row: T) => column.value?.(row) ?? "",
        enableSorting: !!column.value,
        sortingFn: (a, b, id) => compare(a.getValue<CsvValue>(id), b.getValue<CsvValue>(id)),
      })),
    [columns],
  );
  const byId = useMemo(() => new Map(columns.map((column) => [column.id, column])), [columns]);

  // eslint-disable-next-line react-hooks/incompatible-library -- the React Compiler is not enabled here
  const table = useReactTable({
    data: rows,
    columns: definitions,
    state: { sorting, columnVisibility: visibility, pagination },
    getRowId: rowId,
    onSortingChange: setSorting,
    onColumnVisibilityChange: setVisibility,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    autoResetPageIndex: false,
  });

  // Filtering can leave the current page past the end.
  const lastPage = Math.max(0, Math.ceil(rows.length / pagination.pageSize) - 1);
  if (pagination.pageIndex > lastPage) setPagination({ ...pagination, pageIndex: lastPage });

  if (!rows.length) return <EmptyState title={empty?.title ?? t("No records")} description={empty?.description} action={empty?.action} />;

  const pageRows = table.getRowModel().rows;
  const visible = table.getVisibleLeafColumns();
  const hasFooter = columns.some((column) => column.footer);
  const first = pagination.pageIndex * pagination.pageSize + 1;

  return (
    <div>
      <ul className="divide-y md:hidden">
        {pageRows.map((row) => (
          <li key={row.id} className="px-4 py-3">
            {mobile(row.original)}
          </li>
        ))}
      </ul>

      <div className="relative hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-[0.8125rem]">
          <thead>
            <tr className="border-b bg-muted/60">
              {table.getLeafHeaders().map((header) => {
                const column = byId.get(header.column.id);
                const sorted = header.column.getIsSorted();
                const Icon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ChevronsUpDown;
                return (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={sorted ? (sorted === "asc" ? "ascending" : "descending") : undefined}
                    className={cn("px-3 py-2 text-left text-xs font-medium whitespace-nowrap text-muted-foreground first:pl-4 last:pr-4", column?.align === "right" && "text-right")}
                  >
                    {header.column.getCanSort() ? (
                      <button type="button" onClick={header.column.getToggleSortingHandler()} className={cn("inline-flex items-center gap-1 rounded-sm hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", sorted && "text-foreground")}>
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        <Icon className={cn("size-3", !sorted && "opacity-40")} aria-hidden />
                      </button>
                    ) : (
                      column?.header || <span className="sr-only">{t("Actions")}</span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row) => (
              <tr
                key={row.id}
                className={cn("border-b last:border-b-0 hover:bg-accent/45", rowHref && "cursor-pointer")}
                onClick={
                  rowHref &&
                  ((event) => {
                    const target = event.target as HTMLElement;
                    // Menus and dialogs opened from a row bubble through React, not the DOM.
                    if (!event.currentTarget.contains(target) || target.closest("a,button,input,select,[role=menuitem]")) return;
                    if (window.getSelection()?.toString()) return;
                    router.push(rowHref(row.original));
                  })
                }
              >
                {row.getVisibleCells().map((cell) => {
                  const column = byId.get(cell.column.id);
                  return (
                    <td key={cell.id} className={cn("px-3 py-2 align-middle first:pl-4 last:pr-4", column?.align === "right" && "num text-right whitespace-nowrap", column?.className)}>
                      {column && cellContent(column, row.original)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          {hasFooter && (
            <tfoot>
              <tr className="border-t bg-muted/60 font-semibold">
                {visible.map((item) => {
                  const column = byId.get(item.id);
                  return (
                    <td key={item.id} className={cn("px-3 py-2 first:pl-4 last:pr-4", column?.align === "right" && "num text-right whitespace-nowrap")}>
                      {localNumber(column?.footer?.(rows))}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {(rows.length > Math.min(SIZES[0], pageSize) || columnMenu) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t px-4 py-2 text-[0.8125rem] text-muted-foreground" data-print="hide">
          <span className="num">
            {t("{0}–{1} of {2}", first, Math.min(rows.length, first + pagination.pageSize - 1), rows.length)}
          </span>
          <label className="hidden items-center gap-2 sm:flex">
            {t("Rows")}
            <NativeSelect size="sm" className="w-18" value={pagination.pageSize} onChange={(event) => setPagination({ pageIndex: 0, pageSize: Number(event.target.value) })}>
              {[...new Set([...SIZES, pageSize])].sort((a, b) => a - b).map((size) => (
                <NativeSelectOption key={size} value={size}>
                  {digits(size)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
          {columnMenu && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="hidden md:inline-flex">
                  <Columns3 />{" "}{t("Columns")}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-48">
                {table
                  .getAllLeafColumns()
                  .slice(1)
                  .filter((item) => byId.get(item.id)?.header)
                  .map((item) => (
                    <DropdownMenuCheckboxItem key={item.id} checked={item.getIsVisible()} onCheckedChange={(value) => item.toggleVisibility(value)} onSelect={(event) => event.preventDefault()}>
                      {byId.get(item.id)?.header}
                    </DropdownMenuCheckboxItem>
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {lastPage > 0 && (
            <div className="ml-auto flex items-center gap-1">
              <Button variant="outline" size="icon-sm" aria-label={t("Previous page")} disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>
                <ChevronLeft />
              </Button>
              <span className="num px-2">
                {t("Page {0} of {1}", pagination.pageIndex + 1, lastPage + 1)}
              </span>
              <Button variant="outline" size="icon-sm" aria-label={t("Next page")} disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>
                <ChevronRight />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function compare(a: CsvValue, b: CsvValue): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
}
