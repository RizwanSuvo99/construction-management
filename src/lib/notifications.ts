import type { AppNotification } from "@/types";
import { type Books, projectStock } from "./books";
import { daysFromToday, today } from "./dates";
import { type Formatters, plural } from "./format";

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
      title: late
        ? `${fmt.money(bill.due)} overdue to ${bill.payee}`
        : `${fmt.money(bill.due)} due to ${bill.payee} ${days === 0 ? "today" : `in ${plural(days, "day")}`}`,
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
        title: `${project.name} has used ${Math.round(row.used)}% of its budget`,
        detail: `${fmt.compact(row.remaining)} left with ${Math.round(row.progress)}% built`,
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
        title: days < 0 ? `${project.name} is ${plural(-days, "day")} past its deadline` : `${project.name} is due in ${plural(days, "day")}`,
        detail: `${Math.round(row.progress)}% built, expected ${fmt.date(project.expectedEndDate)}`,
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
      title: `${line.material.name} is low: ${fmt.number(line.remaining)} ${line.material.unit.toLowerCase()} left`,
      detail: `${line.project.name}, reorder at ${fmt.number(line.material.reorderLevel)}`,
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
      title: `${stage.name} reached ${update.percent}% at ${project.name}`,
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
