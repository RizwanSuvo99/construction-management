import { sum } from "@/lib/books";
import { commit, getDb } from "@/store/database-store";
import type { Expense, ExpenseCategory, Payment, PaymentMethod } from "@/types";
import { type Operation, ServiceError } from "./data-source";
import { t } from "@/i18n";
import { assertCan, findOrFail, logEntry, newId, nextNumber } from "./shared";

export type ExpenseInput = Omit<Expense, "id" | "number" | "amount">;
export type CategoryInput = Omit<ExpenseCategory, "id">;

export interface FirstPayment {
  amount: number;
  method: PaymentMethod;
  reference: string;
}

/** The one definition of a bill total. The form preview uses it too. */
export const billTotal = (quantity: number, unitPrice: number) => Math.round((quantity * unitPrice + Number.EPSILON) * 100) / 100;

const paidAgainst = (expenseId: string) =>
  sum(getDb().payments.filter((payment) => payment.expenseId === expenseId), (payment) => payment.amount);

/** Keeps the stock purchase in step with the bill that paid for it. */
function syncStock(expense: Expense): Operation[] {
  const existing = getDb().inventory.find((row) => row.expenseId === expense.id);
  if (!expense.materialId) return existing ? [{ type: "delete", collection: "inventory", id: existing.id }] : [];
  return [
    {
      type: "put",
      collection: "inventory",
      record: {
        id: existing?.id ?? newId("stk"),
        materialId: expense.materialId,
        projectId: expense.projectId,
        type: "purchase",
        quantity: expense.quantity,
        unitPrice: expense.unitPrice,
        expenseId: expense.id,
        date: expense.date,
        note: expense.title,
      },
    },
  ];
}

/** Refuses a bill change that would leave less stock than the site already used. */
function assertStockCovers(expenseId: string, next?: Expense) {
  const { inventory, materials } = getDb();
  const existing = inventory.find((row) => row.expenseId === expenseId);
  if (!existing) return;
  const unchangedPlace = next?.materialId === existing.materialId && next?.projectId === existing.projectId;
  const rest = sum(
    inventory.filter((row) => row.id !== existing.id && row.materialId === existing.materialId && row.projectId === existing.projectId),
    (row) => row.quantity,
  );
  if (rest + (unchangedPlace && next ? next.quantity : 0) < -0.001) {
    const material = materials.find((item) => item.id === existing.materialId);
    throw new ServiceError(t("Some of this {0} has already been used on site. Correct the stock usage first.", material?.name ?? t("material")));
  }
}

export const expenseService = {
  async create(input: ExpenseInput, firstPayment?: FirstPayment): Promise<Expense> {
    assertCan("expenses", "create");
    const { expenses, payments } = getDb();
    const amount = billTotal(input.quantity, input.unitPrice);
    if (firstPayment && firstPayment.amount > amount) throw new ServiceError(t("The paid amount is more than the bill total."));
    const expense: Expense = { ...input, id: newId("exp"), number: nextNumber("EXP", expenses.map((row) => row.number)), amount };
    const operations: Operation[] = [{ type: "put", collection: "expenses", record: expense }, ...syncStock(expense)];
    if (firstPayment && firstPayment.amount > 0) {
      const payment: Payment = {
        id: newId("pay"),
        number: nextNumber("PAY", payments.map((row) => row.number)),
        expenseId: expense.id,
        amount: firstPayment.amount,
        method: firstPayment.method,
        reference: firstPayment.reference,
        date: input.date,
        notes: "Paid with the bill",
      };
      operations.push({ type: "put", collection: "payments", record: payment });
    }
    operations.push(logEntry({ action: "created", module: "expenses", record: expense.title, projectId: expense.projectId, description: `Added bill ${expense.number}` }));
    await commit(operations);
    return expense;
  },

  async update(id: string, input: ExpenseInput): Promise<Expense> {
    assertCan("expenses", "edit");
    const current = findOrFail(getDb().expenses, id, "expense");
    const expense: Expense = { ...current, ...input, amount: billTotal(input.quantity, input.unitPrice) };
    if (expense.amount < paidAgainst(id)) {
      throw new ServiceError(t("The new total is less than what has already been paid. Remove a payment first."));
    }
    assertStockCovers(id, expense);
    await commit([
      { type: "put", collection: "expenses", record: expense },
      ...syncStock(expense),
      logEntry({ action: "updated", module: "expenses", record: expense.title, projectId: expense.projectId, description: `Edited bill ${expense.number}` }),
    ]);
    return expense;
  },

  /** Removes the bill with its payments and the stock it brought in. */
  async remove(id: string): Promise<void> {
    assertCan("expenses", "delete");
    const { expenses, payments, inventory, documents } = getDb();
    const expense = findOrFail(expenses, id, "expense");
    assertStockCovers(id);
    await commit([
      { type: "delete", collection: "expenses", id },
      ...payments.filter((row) => row.expenseId === id).map((row): Operation => ({ type: "delete", collection: "payments", id: row.id })),
      ...inventory.filter((row) => row.expenseId === id).map((row): Operation => ({ type: "delete", collection: "inventory", id: row.id })),
      ...documents
        .filter((row) => row.expenseId === id)
        .map((row): Operation => ({ type: "put", collection: "documents", record: { ...row, expenseId: undefined } })),
      logEntry({ action: "deleted", module: "expenses", record: expense.title, projectId: expense.projectId, description: `Deleted bill ${expense.number}` }),
    ]);
  },
};

export const categoryService = {
  async save(input: CategoryInput, id?: string): Promise<void> {
    assertCan("expenses", id ? "edit" : "create");
    const { categories } = getDb();
    const name = input.name.trim();
    const clash = categories.some(
      (item) => item.id !== id && item.parentId === input.parentId && item.name.toLowerCase() === name.toLowerCase(),
    );
    if (clash) throw new ServiceError(t("A category named {0} already exists.", name));
    if (id && input.parentId && categories.some((item) => item.parentId === id)) {
      throw new ServiceError(t("This category has subcategories, so it cannot become one itself."));
    }
    await commit([
      { type: "put", collection: "categories", record: { ...input, name, id: id ?? newId("cat") } },
      logEntry({ action: id ? "updated" : "created", module: "expenses", record: name, description: id ? "Edited an expense category" : "Created an expense category" }),
    ]);
  },

  async setActive(id: string, active: boolean): Promise<void> {
    assertCan("expenses", "edit");
    const category = findOrFail(getDb().categories, id, "category");
    await commit([
      { type: "put", collection: "categories", record: { ...category, active } },
      logEntry({ action: "updated", module: "expenses", record: category.name, description: active ? "Enabled the category" : "Disabled the category" }),
    ]);
  },

  async remove(id: string): Promise<void> {
    assertCan("expenses", "delete");
    const { categories, expenses, materials } = getDb();
    const category = findOrFail(categories, id, "category");
    if (expenses.some((row) => row.categoryId === id)) {
      throw new ServiceError(t("{0} has bills booked under it. Disable it instead.", category.name));
    }
    if (categories.some((row) => row.parentId === id)) throw new ServiceError(t("Delete the subcategories of {0} first.", category.name));
    if (materials.some((row) => row.expenseCategoryId === id)) throw new ServiceError(t("{0} is used by the material catalog.", category.name));
    await commit([
      { type: "delete", collection: "categories", id },
      logEntry({ action: "deleted", module: "expenses", record: category.name, description: "Deleted an expense category" }),
    ]);
  },
};

