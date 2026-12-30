"use client";

import { useMemo } from "react";
import { type Column, DataTable, ExportButton } from "@/components/shared/data-table";
import { FilterBar, FilterSelect, PeriodFilter, usePeriod } from "@/components/shared/filter-bar";
import { PageHeader, Panel } from "@/components/shared/page";
import { MODULE_LABELS } from "@/config/navigation";
import { useApp } from "@/hooks/use-app";
import { matches, useFilters } from "@/hooks/use-filters";
import { useOptions } from "@/hooks/use-options";
import { inRange } from "@/lib/dates";
import { t } from "@/i18n";
import { tStored } from "@/i18n/stored";
import type { ActivityAction, ActivityLog } from "@/types";

const ACTIONS: ActivityAction[] = ["created", "updated", "deleted", "archived", "restored", "paid", "uploaded", "recorded"];
const title = (text: string) => t(text[0].toUpperCase() + text.slice(1));

export function ActivityTable({ entries, hideProject }: { entries: ActivityLog[]; hideProject?: boolean }) {
  const { db, books, fmt } = useApp();
  const options = useOptions();
  const { values, set, reset, active, changed } = useFilters({ search: "", user: "", module: "", action: "", project: "" });
  const period = usePeriod("all");
  const columns = useMemo<Column<ActivityLog>[]>(() => {
    const list: (Column<ActivityLog> | false)[] = [
      { id: "at", header: t("Date and time"), value: (row) => row.at, cell: (row) => <span className="num whitespace-nowrap">{fmt.dateTime(row.at)}</span> },
      { id: "user", header: t("User"), value: (row) => books.users.get(row.userId)?.name ?? t("Former user") },
      { id: "action", header: t("Action"), value: (row) => title(row.action) },
      { id: "module", header: t("Module"), value: (row) => MODULE_LABELS[row.module] },
      { id: "record", header: t("Record"), value: (row) => row.record, cell: (row) => <span className="font-medium">{t(row.record)}</span> },
      !hideProject && { id: "project", header: t("Project"), value: (row) => (row.projectId ? (books.projects.get(row.projectId)?.name ?? "") : "") },
      { id: "description", header: t("Description"), value: (row) => tStored(row.description), cell: (row) => <span className="block min-w-52">{tStored(row.description)}</span> },
    ];
    return list.filter((column) => column !== false);
  }, [books, fmt, hideProject]);
  const rows = entries.filter(
    (row) =>
      matches(values.search, row.record, row.description, tStored(row.description), books.users.get(row.userId)?.name) &&
      (!values.user || row.userId === values.user) &&
      (!values.module || row.module === values.module) &&
      (!values.action || row.action === values.action) &&
      (!values.project || row.projectId === values.project) &&
      inRange(row.at.slice(0, 10), period.range),
  );
  return (
    <Panel flush>
      <div className="border-b p-3">
        <FilterBar search={values.search} onSearch={(value) => set("search", value)} searchPlaceholder={t("Search activity")} active={active + (period.changed ? 1 : 0)} changed={changed || period.changed} onReset={() => { reset(); period.reset(); }} actions={<ExportButton filename="activity-log" columns={columns} rows={rows} />}>
          <FilterSelect label={t("User")} value={values.user} onChange={(value) => set("user", value)} options={db.users.map((user) => ({ value: user.id, label: user.name }))} />
          <FilterSelect label={t("Module")} value={values.module} onChange={(value) => set("module", value)} options={Object.entries(MODULE_LABELS).map(([value, label]) => ({ value, label }))} />
          <FilterSelect label={t("Action")} value={values.action} onChange={(value) => set("action", value)} options={ACTIONS.map((value) => ({ value, label: title(value) }))} className="md:w-34" />
          {!hideProject && <FilterSelect label={t("Project")} value={values.project} onChange={(value) => set("project", value)} options={options.projects} />}
          <PeriodFilter state={period.state} onChange={period.setState} />
        </FilterBar>
      </div>
      <DataTable
        rows={rows}
        columns={columns}
        rowId={(row) => row.id}
        initialSort={{ id: "at", desc: true }}
        empty={{ title: t("No activity in this view"), description: t("Changes made in the app are listed here.") }}
        mobile={(row) => (
          <div>
            <p className="font-medium">{t(row.record)}</p>
            <p className="text-[0.8125rem]">{tStored(row.description)}</p>
            <p className="num mt-0.5 text-xs text-muted-foreground">
              {books.users.get(row.userId)?.name ?? t("Former user")}, {fmt.dateTime(row.at)}
            </p>
          </div>
        )}
      />
    </Panel>
  );
}

export function ActivityPage() {
  const { db } = useApp();
  return (
    <>
      <PageHeader title={t("Activity log")} description={t("Who changed what, and when.")} />
      <ActivityTable entries={db.activity} />
    </>
  );
}
