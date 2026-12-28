import { digits } from "@/i18n";
import type { Column } from "@/components/shared/data-table";
import { sum } from "@/lib/books";
import type { Formatters } from "@/lib/format";
import { cn } from "@/lib/utils";

/** A right-aligned money column with its total. */
export const moneyColumn = <T,>(fmt: Formatters, id: string, header: string, pick: (row: T) => number, strong?: boolean): Column<T> => ({
  id,
  header,
  align: "right",
  value: pick,
  cell: (row) => <span className={cn(strong && "font-medium", pick(row) < 0 && "text-danger")}>{fmt.money(pick(row))}</span>,
  footer: (rows) => fmt.money(sum(rows, pick)),
});

export const countColumn = <T,>(id: string, header: string, pick: (row: T) => number, total = true): Column<T> => ({
  id,
  header,
  align: "right",
  value: pick,
  footer: total ? (rows) => sum(rows, pick) : undefined,
});

export const shareColumn = <T,>(id: string, header: string, pick: (row: T) => number): Column<T> => ({
  id,
  header,
  align: "right",
  value: (row) => Math.round(pick(row) * 10) / 10,
  cell: (row) => digits(`${pick(row).toFixed(1)}%`),
});
