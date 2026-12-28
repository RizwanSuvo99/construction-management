import type { AppNotification } from "@/types";
import { type Books, projectStock } from "./books";
import { daysFromToday, today } from "./dates";
import { t } from "@/i18n";
import { type Formatters, plural, unitName } from "./format";

export function buildNotifications(books: Books, fmt: Formatters): AppNotification[] {
  const { enabled, budgetThreshold, dueWithinDays, deadlineWithinDays } = books.db.settings.notifications;
  const items: AppNotification[] = [];

  for (const bill of books.bills) {
    if (!bill.due || !bill.dueDate) continue;
    const days = daysFromToday(bill.dueDate);
    if (days > dueWithinDays) continue;
    const late = days < 0;
    items.push({
      id: `${late ? "overdue" : "due"}:${bill.id}:${bill.dueDate}`,
      kind: late ? "payment-overdue" : "payment-due",
      title: late ? t("{0} overdue to {1}", fmt.money(bill.due), bill.payee) : t("{0} due to {1} {2}", fmt.money(bill.due), bill.payee, days === 0 ? t("today") : t("in {0}", plural(days, "day"))),
      detail: `${bill.title}, ${bill.project.name}`,
      href: `/expenses/${bill.id}`,
      date: bill.dueDate,
      severity: late ? "danger" : "warning",
    });
  }

  for (const row of books.figures.values()) {
    const { project } = row;
    if (project.archived || project.status === "completed") continue;
    if (row.used >= budgetThreshold) {
      items.push({
        id: `budget:${project.id}:${Math.floor(row.used / 5)}`,
        kind: "budget",
        title: t("{0} has used {1}% of its budget", project.name, Math.round(row.used)),
        detail: t("{0} left with {1}% built", fmt.compact(row.remaining), Math.round(row.progress)),
        href: `/projects/${project.id}/budget`,
        date: today(),
        severity: row.used > 100 ? "danger" : "warning",
      });
    }
    const days = daysFromToday(project.expectedEndDate);
    if (days <= deadlineWithinDays) {
      items.push({
        id: `deadline:${project.id}:${project.expectedEndDate}`,
        kind: "deadline",
        title: days < 0 ? t("{0} is {1} past its deadline", project.name, plural(-days, "day")) : t("{0} is due in {1}", project.name, plural(days, "day")),
        detail: t("{0}% built, expected {1}", Math.round(row.progress), fmt.date(project.expectedEndDate)),
        href: `/projects/${project.id}/progress`,
        date: project.expectedEndDate,
        severity: days < 0 ? "danger" : "warning",
      });
    }
  }

  for (const line of projectStock(books)) {
    if (!line.low || !line.project || line.project.archived) continue;
    items.push({
      id: `stock:${line.key}:${line.remaining}`,
      kind: "low-stock",
      title: t("{0} is low: {1} {2} left", line.material.name, fmt.number(line.remaining), unitName(line.material.unit)),
      detail: t("{0}, reorder at {1}", line.project.name, fmt.number(line.material.reorderLevel)),
      href: `/projects/${line.project.id}/materials`,
      date: today(),
      severity: "warning",
    });
  }

  for (const update of books.db.progress) {
    if (daysFromToday(update.date) < -14) continue;
    const project = books.projects.get(update.projectId);
    const stage = books.db.stages.find((item) => item.id === update.stageId);
    if (!project || !stage) continue;
    items.push({
      id: `progress:${update.id}`,
      kind: "progress",
      title: t("{0} reached {1}% at {2}", stage.name, update.percent, project.name),
      detail: update.notes,
      href: `/projects/${project.id}/progress`,
      date: update.date,
      severity: "info",
    });
  }

  const rank = { danger: 0, warning: 1, info: 2 };
  return items
    .filter((item) => enabled[item.kind])
    .sort((a, b) => rank[a.severity] - rank[b.severity] || a.date.localeCompare(b.date));
}
