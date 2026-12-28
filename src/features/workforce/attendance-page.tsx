"use client";

import { CheckCheck, ChevronLeft, ChevronRight, HandCoins } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PersonAvatar } from "@/components/shared/avatar";
import { Combobox } from "@/components/shared/combobox";
import { EmptyState, FigureStrip, PageHeader, Panel } from "@/components/shared/page";
import { ATTENDANCE } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ExpenseTable } from "@/features/expenses/expense-table";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { useOptions } from "@/hooks/use-options";
import { sum } from "@/lib/books";
import { shiftDate, today } from "@/lib/dates";
import { plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import { employeeService } from "@/services";
import { openModal } from "@/store/modal-store";
import type { AttendanceStatus } from "@/types";
import { t } from "@/i18n";
import { daysWorked } from "./workforce-forms";

const CHOICES = Object.entries(ATTENDANCE) as [AttendanceStatus, (typeof ATTENDANCE)[AttendanceStatus]][];
const PICKED: Record<string, string> = {
  positive: "bg-positive-soft text-positive",
  info: "bg-info-soft text-info",
  danger: "bg-danger-soft text-danger",
  warning: "bg-warning-soft text-warning",
};

export function AttendancePage() {
  const { db, can, fmt } = useApp();
  const { openProjects } = useOptions();
  const { pending, run } = useAction();
  const [date, setDate] = useState(today());
  const [chosen, setChosen] = useState("");
  // Follow the project list if the current choice disappears, e.g. after switching user.
  const projectId = openProjects.some((option) => option.value === chosen) ? chosen : (openProjects.find((option) => db.employees.some((person) => person.projectId === option.value))?.value ?? "");
  const people = db.employees.filter((person) => person.projectId === projectId && person.status !== "inactive" && person.joiningDate <= date);
  const records = new Map(db.attendance.filter((row) => row.date === date).map((row) => [row.employeeId, row]));
  const marked = people.filter((person) => records.has(person.id));
  const count = (status: AttendanceStatus) => marked.filter((person) => records.get(person.id)?.status === status).length;
  const editable = can("workforce", "create");
  const monthStart = `${date.slice(0, 7)}-01`;
  const mark = (ids: string[], status: AttendanceStatus, message?: string) => run(() => employeeService.markAttendance(ids.map((employeeId) => ({ employeeId, projectId, status })), date), message);

  return (
    <>
      <PageHeader title={t("Attendance")} description={t("Mark each person for the day. Days worked feed the wage form.")} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Combobox label={t("Project")} value={projectId} onChange={setChosen} options={openProjects} placeholder={t("Choose a project")} className="w-full sm:w-72" />
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" aria-label={t("Previous day")} onClick={() => setDate(shiftDate(date, -1))}>
            <ChevronLeft />
          </Button>
          <Input type="date" aria-label={t("Attendance date")} value={date} max={today()} onChange={(event) => event.target.value && setDate(event.target.value)} className="w-38" />
          <Button variant="outline" size="icon" aria-label={t("Next day")} disabled={date >= today()} onClick={() => setDate(shiftDate(date, 1))}>
            <ChevronRight />
          </Button>
        </div>
        {editable && people.length > marked.length && (
          <Button className="sm:ml-auto" disabled={pending} onClick={() => void mark(people.filter((person) => !records.has(person.id)).map((person) => person.id), "present", t("Everyone unmarked is now present"))}>
            <CheckCheck />{" "}{t("Mark the rest present")}
          </Button>
        )}
      </div>
      <FigureStrip
        className="mb-4"
        items={[
          { label: t("Present"), value: count("present") + count("half-day"), note: count("half-day") ? t("{0} for half a day", count("half-day")) : undefined },
          { label: t("Absent"), value: count("absent"), tone: count("absent") ? "danger" : undefined },
          { label: t("On leave"), value: count("leave") },
          { label: t("Not marked"), value: people.length - marked.length },
        ]}
      />
      <Panel flush>
        {people.length ? (
          <ul className="divide-y">
            {people.map((person) => {
              const current = records.get(person.id)?.status;
              const month = db.attendance.filter((row) => row.employeeId === person.id && row.date >= monthStart && row.date <= date);
              return (
                <li key={person.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
                  <PersonAvatar name={person.name} photo={person.photo} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/workforce/${person.id}`} className="font-medium underline-offset-3 hover:underline">
                      {person.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {t("{0}, {1} days this month", t(person.designation), fmt.number(daysWorked(month)))}
                    </p>
                  </div>
                  <div role="radiogroup" aria-label={t("Attendance for {0}", person.name)} className="grid w-full grid-cols-4 rounded-lg border border-input p-0.5 sm:w-auto">
                    {CHOICES.map(([status, look]) => (
                      <button
                        key={status}
                        type="button"
                        role="radio"
                        aria-checked={current === status}
                        disabled={!editable || pending}
                        onClick={() => current !== status && void mark([person.id], status)}
                        className={cn("rounded-md px-2.5 py-1 text-xs whitespace-nowrap text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed", current === status && cn("font-semibold", PICKED[look.tone]))}
                      >
                        {look.label}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title={t("No one to mark")} description={t("Nobody was working on this project on that day.")} />
        )}
      </Panel>
    </>
  );
}

export function WagesPage() {
  const { books, can, fmt } = useApp();
  const wages = books.bills.filter((bill) => bill.payeeType === "laborer");
  const month = today().slice(0, 7);
  return (
    <>
      <PageHeader
        title={t("Wages")}
        description={t("Wages and salaries paid directly to people. Each one is a Labor expense on its project.")}
        actions={
          can("workforce", "create") &&
          can("expenses", "create") && (
            <Button onClick={() => openModal("wage", {})}>
              <HandCoins />{" "}{t("Record wages")}
            </Button>
          )
        }
      />
      <FigureStrip
        className="mb-4"
        items={[
          { label: t("Wages recorded"), value: fmt.money(sum(wages, (bill) => bill.amount)), note: plural(wages.length, "record") },
          { label: t("This month"), value: fmt.money(sum(wages, (bill) => (bill.date.startsWith(month) ? bill.amount : 0))) },
          { label: t("Paid"), value: fmt.money(sum(wages, (bill) => bill.paid)) },
          { label: t("Due"), value: fmt.money(sum(wages, (bill) => bill.due)) },
        ]}
      />
      <ExpenseTable bills={wages} hide={["category"]} detailed exportName="wages" />
    </>
  );
}
