import { plural } from "./format";
import { STAGES } from "@/config/constants";
import type {
  Database,
  Employee,
  Entity,
  Expense,
  ExpenseCategory,
  Investment,
  Material,
  Payment,
  PaymentStatus,
  Project,
  ProjectStage,
  Supplier,
  User,
} from "@/types";
import { t } from "@/i18n";
import { type DateRange, inRange, monthKey, monthsBetween, today } from "./dates";

/**
 * Every figure in the application is computed here, from three kinds of record:
 *
 *   Investment  money put into a project
 *   Expense     a bill: cost the project has taken on, paid or not
 *   Payment     money that has left the project against a bill
 *
 *   spent       = sum of bills
 *   outstanding = bills − payments          (owed to suppliers and workers)
 *   available   = investments − payments    (cash still held)
 *   remaining   = budget − bills            (what the plan still allows)
 */

export const sum = <T>(items: readonly T[], pick: (item: T) => number) =>
  items.reduce((total, item) => total + pick(item), 0);

export const share = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);

export function groupBy<T>(items: readonly T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const id = key(item);
    const group = groups.get(id);
    if (group) group.push(item);
    else groups.set(id, [item]);
  }
  return groups;
}

const byId = <T extends Entity>(items: T[]) => new Map(items.map((item) => [item.id, item]));

/* ------------------------------------------------------------------ views */

export interface Bill extends Expense {
  project: Project;
  category: ExpenseCategory;
  /** Top-level category; equals `category` unless that is a subcategory. */
  root: ExpenseCategory;
  payee: string;
  paid: number;
  due: number;
  status: PaymentStatus;
  overdue: boolean;
}

export interface ProjectFigures {
  project: Project;
  budget: number;
  invested: number;
  landInvested: number;
  constructionInvested: number;
  spent: number;
  paid: number;
  outstanding: number;
  available: number;
  remaining: number;
  /** Share of budget spent, 0 to 100 or more. */
  used: number;
  /** Weighted physical progress, 0 to 100. */
  progress: number;
  stages: ProjectStage[];
}

export interface Books {
  db: Database;
  projects: Map<string, Project>;
  categories: Map<string, ExpenseCategory>;
  suppliers: Map<string, Supplier>;
  employees: Map<string, Employee>;
  materials: Map<string, Material>;
  users: Map<string, User>;
  bills: Bill[];
  billById: Map<string, Bill>;
  paymentsByBill: Map<string, Payment[]>;
  figures: Map<string, ProjectFigures>;
}

const MISSING_CATEGORY: ExpenseCategory = {
  id: "missing",
  name: t("Uncategorised"),
  description: "",
  icon: "other",
  color: "#77736a",
  active: false,
};

export function buildBooks(db: Database): Books {
  const projects = byId(db.projects);
  const categories = byId(db.categories);
  const suppliers = byId(db.suppliers);
  const employees = byId(db.employees);
  const paymentsByBill = groupBy(db.payments, (payment) => payment.expenseId);
  const now = today();

  const bills = db.expenses.flatMap((expense): Bill[] => {
    const project = projects.get(expense.projectId);
    if (!project) return [];
    const category = categories.get(expense.categoryId) ?? MISSING_CATEGORY;
    const root = (category.parentId && categories.get(category.parentId)) || category;
    const paid = sum(paymentsByBill.get(expense.id) ?? [], (payment) => payment.amount);
    const due = Math.max(0, expense.amount - paid);
    const payee =
      (expense.supplierId && suppliers.get(expense.supplierId)?.company) ||
      (expense.employeeId && employees.get(expense.employeeId)?.name) ||
      expense.payeeName ||
      t("Not specified");
    return [
      {
        ...expense,
        project,
        category,
        root,
        payee,
        paid,
        due,
        status: due === 0 ? "paid" : paid > 0 ? "partial" : "unpaid",
        overdue: due > 0 && !!expense.dueDate && expense.dueDate < now,
      },
    ];
  });

  const billsByProject = groupBy(bills, (bill) => bill.projectId);
  const investmentsByProject = groupBy(db.investments, (item) => item.projectId);
  const stagesByProject = groupBy(db.stages, (stage) => stage.projectId);

  const figures = new Map(
    db.projects.map((project): [string, ProjectFigures] => {
      const stages = [...(stagesByProject.get(project.id) ?? [])].sort((a, b) => a.order - b.order);
      return [
        project.id,
        projectFigures(project, billsByProject.get(project.id) ?? [], investmentsByProject.get(project.id) ?? [], stages),
      ];
    }),
  );

  return {
    db,
    projects,
    categories,
    suppliers,
    employees,
    materials: byId(db.materials),
    users: byId(db.users),
    bills,
    billById: byId(bills),
    paymentsByBill,
    figures,
  };
}

export const totalBudget = (project: Project) =>
  project.budget.land + project.budget.construction + project.budget.additional;

export function weightedProgress(stages: ProjectStage[]): number {
  const weightOf = (name: string) => STAGES.find((stage) => stage.name === name)?.weight ?? 1;
  const total = sum(stages, (stage) => weightOf(stage.name));
  return total ? sum(stages, (stage) => stage.percent * weightOf(stage.name)) / total : 0;
}

function projectFigures(project: Project, bills: Bill[], investments: Investment[], stages: ProjectStage[]): ProjectFigures {
  const budget = totalBudget(project);
  const landInvested = sum(investments, (item) => (item.purpose === "land" ? item.amount : 0));
  const constructionInvested = sum(investments, (item) => (item.purpose === "construction" ? item.amount : 0));
  const invested = landInvested + constructionInvested;
  const spent = sum(bills, (bill) => bill.amount);
  const paid = sum(bills, (bill) => bill.paid);
  return {
    project,
    budget,
    invested,
    landInvested,
    constructionInvested,
    spent,
    paid,
    outstanding: sum(bills, (bill) => bill.due),
    available: invested - paid,
    remaining: budget - spent,
    used: share(spent, budget),
    progress: weightedProgress(stages),
    stages,
  };
}

export type FigureTotals = Omit<ProjectFigures, "project" | "stages" | "progress">;

export function totalFigures(rows: ProjectFigures[]): FigureTotals {
  const total = (pick: (row: ProjectFigures) => number) => sum(rows, pick);
  const budget = total((row) => row.budget);
  const spent = total((row) => row.spent);
  return {
    budget,
    invested: total((row) => row.invested),
    landInvested: total((row) => row.landInvested),
    constructionInvested: total((row) => row.constructionInvested),
    spent,
    paid: total((row) => row.paid),
    outstanding: total((row) => row.outstanding),
    available: total((row) => row.available),
    remaining: total((row) => row.remaining),
    used: share(spent, budget),
  };
}

/* ------------------------------------------------------------- aggregates */

export interface CategoryTotal {
  category: ExpenseCategory;
  bills: number;
  amount: number;
  paid: number;
  due: number;
}

export function totalsByCategory(bills: Bill[]): CategoryTotal[] {
  return [...groupBy(bills, (bill) => bill.root.id).values()]
    .map((group) => ({
      category: group[0].root,
      bills: group.length,
      amount: sum(group, (bill) => bill.amount),
      paid: sum(group, (bill) => bill.paid),
      due: sum(group, (bill) => bill.due),
    }))
    .sort((a, b) => b.amount - a.amount);
}

export const inCategory = (bill: Bill, categoryId: string) =>
  bill.categoryId === categoryId || bill.root.id === categoryId;

export interface MonthTotal {
  month: string;
  invested: number;
  spent: number;
  paid: number;
}

/** Monthly flows. Months with no movement are kept so the time axis stays honest. */
export function totalsByMonth(bills: Bill[], investments: Investment[], payments: Payment[], range: DateRange = {}): MonthTotal[] {
  const keep = <T extends { date: string }>(items: T[]) => items.filter((item) => inRange(item.date, range));
  const spent = keep(bills);
  const invested = keep(investments);
  const paid = keep(payments);
  const dates = [...spent, ...invested, ...paid].map((item) => item.date).sort();
  if (!dates.length) return [];
  const rows = new Map(
    monthsBetween(dates[0], dates[dates.length - 1]).map((month) => [month, { month, invested: 0, spent: 0, paid: 0 }]),
  );
  const add = (items: { date: string; amount: number }[], key: "invested" | "spent" | "paid") => {
    for (const item of items) {
      const row = rows.get(monthKey(item.date));
      if (row) row[key] += item.amount;
    }
  };
  add(spent, "spent");
  add(invested, "invested");
  add(paid, "paid");
  return [...rows.values()];
}

/* ----------------------------------------------------------------- ledger */

export interface LedgerEntry extends Entity {
  number: string;
  date: string;
  project: Project;
  type: "Investment" | "Payment";
  category: string;
  description: string;
  /** Money out. */
  debit: number;
  /** Money in. */
  credit: number;
  /** Cash held after this entry, across the projects shown. */
  balance: number;
  reference: string;
}

/** Cash book: investments in, payments out, running balance. Unpaid bills do not appear. */
export function buildLedger(books: Books, projectId?: string): LedgerEntry[] {
  const entries: Omit<LedgerEntry, "balance">[] = [];
  for (const item of books.db.investments) {
    const project = books.projects.get(item.projectId);
    if (!project || (projectId && item.projectId !== projectId)) continue;
    entries.push({
      id: item.id,
      number: item.number,
      date: item.date,
      project,
      type: "Investment",
      category: item.purpose === "land" ? t("Land capital") : t("Construction capital"),
      description: item.source,
      debit: 0,
      credit: item.amount,
      reference: item.reference,
    });
  }
  for (const payment of books.db.payments) {
    const bill = books.billById.get(payment.expenseId);
    if (!bill || (projectId && bill.projectId !== projectId)) continue;
    entries.push({
      id: payment.id,
      number: payment.number,
      date: payment.date,
      project: bill.project,
      type: "Payment",
      category: bill.root.name,
      description: t("{0}, paid to {1}", bill.title, bill.payee),
      debit: payment.amount,
      credit: 0,
      reference: payment.reference,
    });
  }
  entries.sort(
    (a, b) => a.date.localeCompare(b.date) || b.credit - a.credit || a.number.localeCompare(b.number),
  );
  let balance = 0;
  return entries.map((entry) => {
    balance += entry.credit - entry.debit;
    return { ...entry, balance };
  });
}

/* -------------------------------------------------------------- inventory */

export interface StockLine {
  key: string;
  material: Material;
  project?: Project;
  purchased: number;
  used: number;
  adjusted: number;
  remaining: number;
  averagePrice: number;
  purchaseValue: number;
  low: boolean;
  /** Projects whose own stock of this material is low (catalog totals only). */
  lowProjects: number;
}

const round = (value: number) => Math.round(value * 100) / 100;

function stockLine(material: Material, rows: Database["inventory"], project?: Project): StockLine {
  const quantityOf = (type: string) => sum(rows, (row) => (row.type === type ? row.quantity : 0));
  const purchased = quantityOf("purchase");
  const purchaseValue = sum(rows, (row) => (row.type === "purchase" ? row.quantity * (row.unitPrice ?? 0) : 0));
  const remaining = round(sum(rows, (row) => row.quantity));
  return {
    key: `${project?.id ?? "all"}:${material.id}`,
    material,
    project,
    purchased: round(purchased),
    used: round(0 - quantityOf("usage")),
    adjusted: round(quantityOf("adjustment")),
    remaining,
    averagePrice: purchased ? purchaseValue / purchased : 0,
    purchaseValue,
    low: remaining <= material.reorderLevel,
    lowProjects: 0,
  };
}

/** One line per material per project that has ever stocked it. */
export function projectStock(books: Books, projectId?: string): StockLine[] {
  const rows = projectId ? books.db.inventory.filter((row) => row.projectId === projectId) : books.db.inventory;
  return [...groupBy(rows, (row) => `${row.projectId}:${row.materialId}`).values()].flatMap((group) => {
    const material = books.materials.get(group[0].materialId);
    const project = books.projects.get(group[0].projectId);
    if (!material || !project) return [];
    const line = stockLine(material, group, project);
    // A finished project running its stock down is not a shortage.
    return [{ ...line, low: line.low && project.status !== "completed" }];
  });
}

export function materialTotals(books: Books): StockLine[] {
  const rows = groupBy(books.db.inventory, (row) => row.materialId);
  const low = groupBy(projectStock(books).filter((line) => line.low), (line) => line.material.id);
  return books.db.materials.map((material) => {
    const lowProjects = low.get(material.id)?.length ?? 0;
    return { ...stockLine(material, rows.get(material.id) ?? [], undefined), low: lowProjects > 0, lowProjects };
  });
}

/* -------------------------------------------------------------- attention */

export interface AttentionItem {
  project: Project;
  severity: "danger" | "warning";
  reasons: string[];
}

export function projectsNeedingAttention(books: Books, threshold: number): AttentionItem[] {
  const now = today();
  return [...books.figures.values()]
    .filter(({ project }) => !project.archived && project.status !== "completed")
    .flatMap((row): AttentionItem[] => {
      const danger: string[] = [];
      const warning: string[] = [];
      const overdue = books.bills.filter((bill) => bill.projectId === row.project.id && bill.overdue).length;
      const delayed = row.stages.filter((stage) => stage.percent < 100 && stage.percent > 0 && stage.expectedEndDate && stage.expectedEndDate < now);

      if (row.project.expectedEndDate < now) danger.push(t("Past its completion date at {0}% built", Math.round(row.progress)));
      if (row.available < 0) danger.push(t("Payments exceed money invested"));
      if (row.used > 100) danger.push(t("Budget exceeded at {0}%", Math.round(row.used)));
      else if (row.used >= threshold) warning.push(t("{0}% of budget spent", Math.round(row.used)));
      if (overdue) danger.push(plural(overdue, "overdue bill"));
      if (delayed.length && row.project.status === "active") warning.push(t("{0} is behind schedule", delayed[0].name));
      if (row.project.status === "on-hold") warning.push(t("Work is on hold"));

      const reasons = [...danger, ...warning];
      return reasons.length ? [{ project: row.project, severity: danger.length ? "danger" : "warning", reasons }] : [];
    })
    .sort((a, b) => a.severity.localeCompare(b.severity) || b.reasons.length - a.reasons.length);
}

/** Unpaid bills with a due date, soonest first. */
export const upcomingBills = (bills: Bill[]) =>
  bills.filter((bill) => bill.due > 0 && bill.dueDate).sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
