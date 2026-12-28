"use client";

import { HandCoins, Pencil, Trash2, UserPlus } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo } from "react";
import { asOptions } from "@/components/forms/fields";
import { PersonAvatar } from "@/components/shared/avatar";
import { confirm } from "@/components/shared/confirm";
import { type Column, DataTable, ExportButton } from "@/components/shared/data-table";
import { FilterBar, FilterSelect } from "@/components/shared/filter-bar";
import { NotFound } from "@/components/shared/not-found";
import { DetailList, FigureStrip, PageHeader, Panel } from "@/components/shared/page";
import { RowActions } from "@/components/shared/row-actions";
import { ATTENDANCE, EmploymentBadge, employmentLabel, Status } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { DESIGNATIONS } from "@/config/constants";
import { ExpenseTable } from "@/features/expenses/expense-table";
import { useApp } from "@/hooks/use-app";
import { matches, useFilters } from "@/hooks/use-filters";
import { useOptions } from "@/hooks/use-options";
import { sum } from "@/lib/books";
import type { Formatters } from "@/lib/format";
import { employeeService } from "@/services";
import { openModal } from "@/store/modal-store";
import type { Employee } from "@/types";
import { t } from "@/i18n";
import { daysWorked } from "./workforce-forms";

export const wageText = (person: Employee, fmt: Formatters) => t(person.wageType === "monthly" ? "{0} a month" : "{0} a day", fmt.money(person.wage));

const confirmDelete = (person: Employee, onDone?: () => void) =>
  confirm({ title: t("Delete {0}?", person.name), description: t("Their attendance is removed too. Someone with wage records cannot be deleted; set them to inactive instead."), confirmLabel: t("Delete employee"), success: t("Employee deleted"), action: () => employeeService.remove(person.id), onDone });

function PersonActions({ person }: { person: Employee }) {
  const { can } = useApp();
  return (
    <RowActions
      label={person.name}
      actions={[
        { label: t("Record wages"), icon: HandCoins, onSelect: () => openModal("wage", { employeeId: person.id }), hidden: !can("workforce", "create") || !can("expenses", "create") },
        { label: t("Edit"), icon: Pencil, onSelect: () => openModal("employee", { employee: person }), hidden: !can("workforce", "edit") },
        { label: t("Delete"), icon: Trash2, destructive: true, onSelect: () => confirmDelete(person), hidden: !can("workforce", "delete") },
      ]}
    />
  );
}

export function EmployeeTable({ people, hideProject }: { people: Employee[]; hideProject?: boolean }) {
  const { books, can, fmt } = useApp();
  const options = useOptions();
  const { values, set, reset, active, changed } = useFilters({ search: "", designation: "", project: "", status: "" });
  const rows = people.filter(
    (person) =>
      matches(values.search, person.name, person.code, person.phone, person.address) &&
      (!values.designation || person.designation === values.designation) &&
      (!values.project || person.projectId === values.project) &&
      (!values.status || person.status === values.status),
  );
  const columns = useMemo<Column<Employee>[]>(() => {
    const list: (Column<Employee> | false)[] = [
      { id: "name", header: t("Employee"), value: (row) => row.name, cell: (row) => (<span className="flex items-center gap-2.5"><PersonAvatar name={row.name} photo={row.photo} /><span><Link href={`/workforce/${row.id}`} className="font-medium underline-offset-3 hover:underline">{row.name}</Link><span className="num block text-xs text-muted-foreground">{row.code}</span></span></span>) },
      { id: "designation", header: t("Designation"), value: (row) => row.designation },
      !hideProject && { id: "project", header: t("Assigned project"), value: (row) => (row.projectId ? (books.projects.get(row.projectId)?.name ?? "") : t("Not assigned")) },
      { id: "phone", header: t("Phone"), value: (row) => row.phone, cell: (row) => <a href={`tel:${row.phone}`} className="num whitespace-nowrap underline-offset-3 hover:underline">{row.phone}</a> },
      { id: "address", header: t("Address"), hidden: true, value: (row) => row.address },
      { id: "joined", header: t("Joined"), value: (row) => row.joiningDate, cell: (row) => <span className="num whitespace-nowrap">{fmt.date(row.joiningDate)}</span> },
      { id: "wage", header: t("Salary or wage"), align: "right", value: (row) => row.wage, cell: (row) => wageText(row, fmt) },
      { id: "status", header: t("Status"), value: (row) => employmentLabel(row.status), cell: (row) => <EmploymentBadge status={row.status} /> },
      { id: "actions", header: "", cell: (row) => <PersonActions person={row} /> },
    ];
    return list.filter((column) => column !== false);
  }, [books, fmt, hideProject]);
  return (
    <Panel flush>
      <div className="border-b p-3">
        <FilterBar search={values.search} onSearch={(value) => set("search", value)} searchPlaceholder={t("Search people")} active={active} changed={changed} onReset={reset} actions={can("workforce", "export") && <ExportButton filename="employees" columns={columns} rows={rows} />}>
          <FilterSelect label={t("Designation")} value={values.designation} onChange={(value) => set("designation", value)} options={asOptions(DESIGNATIONS)} className="md:w-44" />
          {!hideProject && <FilterSelect label={t("Project")} value={values.project} onChange={(value) => set("project", value)} options={options.projects} />}
          <FilterSelect label={t("Status")} value={values.status} onChange={(value) => set("status", value)} options={[{ value: "active", label: t("Active") }, { value: "on-leave", label: t("On leave") }, { value: "inactive", label: t("Inactive") }]} />
        </FilterBar>
      </div>
      <DataTable
        rows={rows}
        columns={columns}
        rowId={(row) => row.id}
        rowHref={(row) => `/workforce/${row.id}`}
        initialSort={{ id: "name", desc: false }}
        columnMenu
        empty={{ title: people.length ? t("No one matches these filters") : t("No one is assigned here yet"), description: people.length ? t("Clear a filter to see more.") : t("Add an employee, or change the assigned project of an existing one.") }}
        mobile={(row) => (
          <div className="flex items-start gap-3">
            <PersonAvatar name={row.name} photo={row.photo} className="size-10" />
            <div className="min-w-0 flex-1">
              <Link href={`/workforce/${row.id}`} className="font-medium">
                {row.name}
              </Link>
              <p className="text-[0.8125rem] text-muted-foreground">
                {t(row.designation)}, {wageText(row, fmt)}
              </p>
              <div className="mt-1.5 flex items-center gap-3">
                <EmploymentBadge status={row.status} />
                <a href={`tel:${row.phone}`} className="num text-[0.8125rem] text-primary">
                  {row.phone}
                </a>
              </div>
            </div>
            <PersonActions person={row} />
          </div>
        )}
      />
    </Panel>
  );
}

export function PeoplePage() {
  const { db, can } = useApp();
  return (
    <>
      <PageHeader
        title={t("Employees & workforce")}
        description={t("Office staff, site teams and daily workers.")}
        actions={
          can("workforce", "create") && (
            <Button onClick={() => openModal("employee", {})}>
              <UserPlus />{" "}{t("Add employee")}
            </Button>
          )
        }
      />
      <EmployeeTable people={db.employees} />
    </>
  );
}

export function PersonDetail() {
  const { id } = useParams<{ id: string }>();
  const { books, db, can, fmt } = useApp();
  const router = useRouter();
  const person = books.employees.get(id);
  if (!person) return <NotFound what={t("employee")} href="/workforce" back={t("All people")} />;
  const wages = books.bills.filter((bill) => bill.employeeId === id);
  const attendance = db.attendance.filter((row) => row.employeeId === id).sort((a, b) => b.date.localeCompare(a.date));
  const project = person.projectId ? books.projects.get(person.projectId) : undefined;
  return (
    <>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <PersonAvatar name={person.name} photo={person.photo} className="size-11 text-sm" /> {person.name}
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-2">
            {t(person.designation)} <span className="num">{person.code}</span> <EmploymentBadge status={person.status} />
          </span>
        }
        actions={
          <>
            {can("workforce", "delete") && (
              <Button variant="ghost" onClick={() => confirmDelete(person, () => router.push("/workforce"))}>
                <Trash2 />{" "}{t("Delete")}
              </Button>
            )}
            {can("workforce", "edit") && (
              <Button variant="outline" onClick={() => openModal("employee", { employee: person })}>
                <Pencil />{" "}{t("Edit")}
              </Button>
            )}
            {can("workforce", "create") && can("expenses", "create") && (
              <Button onClick={() => openModal("wage", { employeeId: id })}>
                <HandCoins />{" "}{t("Record wages")}
              </Button>
            )}
          </>
        }
      />
      <FigureStrip
        className="mb-4"
        items={[
          { label: person.wageType === "monthly" ? t("Monthly salary") : t("Daily wage"), value: fmt.money(person.wage) },
          { label: t("Days worked"), value: fmt.number(daysWorked(attendance)), note: t("Of {0} recorded", attendance.length) },
          { label: t("Wages recorded"), value: fmt.money(sum(wages, (bill) => bill.amount)) },
          { label: t("Wages due"), value: fmt.money(sum(wages, (bill) => bill.due)) },
        ]}
      />
      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1.6fr]">
        <Panel title={t("Details")}>
          <DetailList
            items={[
              { label: t("Phone"), value: <a href={`tel:${person.phone}`} className="num text-primary underline-offset-3 hover:underline">{person.phone}</a> },
              { label: t("Address"), value: person.address },
              { label: t("Assigned project"), value: project ? <Link href={`/projects/${project.id}/workforce`} className="text-primary underline-offset-3 hover:underline">{project.name}</Link> : t("Not assigned") },
              { label: t("Joining date"), value: fmt.date(person.joiningDate) },
            ]}
          />
        </Panel>
        <Panel title={t("Recent attendance")}>
          {attendance.length ? (
            <ul className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
              {attendance.slice(0, 18).map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-2 text-[0.8125rem]">
                  <span className="num">{fmt.date(row.date)}</span>
                  <Status tone={ATTENDANCE[row.status].tone}>{ATTENDANCE[row.status].label}</Status>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">{t("No attendance recorded.")}</p>
          )}
        </Panel>
      </div>
      <h2 className="mb-3 text-lg font-semibold">{t("Wage and payment records")}</h2>
      <ExpenseTable bills={wages} hide={["supplier", "category"]} detailed exportName={`${person.code}-wages`} />
    </>
  );
}
