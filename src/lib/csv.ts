import { saveBlob } from "./files";

export type CsvValue = string | number;

const cell = (value: CsvValue) => {
  if (typeof value === "number") return String(value);
  // A leading formula character would be executed by spreadsheet software.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};

export function downloadCsv(filename: string, headers: string[], rows: CsvValue[][]) {
  const text = [headers, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
  // The byte-order mark lets Excel read ৳ and Bangla text correctly.
  saveBlob(new Blob(["\uFEFF", text], { type: "text/csv;charset=utf-8" }), `${filename}.csv`);
}
