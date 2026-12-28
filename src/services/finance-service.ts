import { sum } from "@/lib/books";
import { commit, getDb } from "@/store/database-store";
import type { Investment, Payment } from "@/types";
import { ServiceError } from "./data-source";
import { t } from "@/i18n";
import { assertCan, findOrFail, logEntry, newId, nextNumber } from "./shared";

export type InvestmentInput = Omit<Investment, "id" | "number">;
export type PaymentInput = Omit<Payment, "id" | "number">;

export const financeService = {
  async saveInvestment(input: InvestmentInput, id?: string): Promise<void> {
    assertCan("finance", id ? "edit" : "create");
    const { investments } = getDb();
    const existing = id ? findOrFail(investments, id, "investment") : undefined;
    const record: Investment = {
      ...input,
      id: existing?.id ?? newId("inv"),
      number: existing?.number ?? nextNumber("INV", investments.map((row) => row.number)),
    };
    await commit([
      { type: "put", collection: "investments", record },
      logEntry({
        action: existing ? "updated" : "created",
        module: "finance",
        record: record.source,
        projectId: record.projectId,
        description: existing ? `Edited investment ${record.number}` : `Recorded investment ${record.number}`,
      }),
    ]);
  },

  async removeInvestment(id: string): Promise<void> {
    assertCan("finance", "delete");
    const record = findOrFail(getDb().investments, id, "investment");
    await commit([
      { type: "delete", collection: "investments", id },
      logEntry({ action: "deleted", module: "finance", record: record.source, projectId: record.projectId, description: `Deleted investment ${record.number}` }),
    ]);
  },

  /** Records a full or partial payment against one bill. */
  async addPayment(input: PaymentInput): Promise<void> {
    assertCan("finance", "create");
    const { expenses, payments } = getDb();
    const expense = findOrFail(expenses, input.expenseId, "bill");
    const due = expense.amount - sum(payments.filter((row) => row.expenseId === expense.id), (row) => row.amount);
    if (input.amount > due + 0.001) throw new ServiceError(t("The payment is more than the amount still due on this bill."));
    const record: Payment = { ...input, id: newId("pay"), number: nextNumber("PAY", payments.map((row) => row.number)) };
    await commit([
      { type: "put", collection: "payments", record },
      logEntry({ action: "paid", module: "finance", record: expense.title, projectId: expense.projectId, description: `Recorded payment ${record.number} against ${expense.number}` }),
    ]);
  },

  async removePayment(id: string): Promise<void> {
    assertCan("finance", "delete");
    const { payments, expenses } = getDb();
    const record = findOrFail(payments, id, "payment");
    const expense = expenses.find((row) => row.id === record.expenseId);
    await commit([
      { type: "delete", collection: "payments", id },
      logEntry({ action: "deleted", module: "finance", record: expense?.title ?? record.number, projectId: expense?.projectId, description: `Deleted payment ${record.number}` }),
    ]);
  },
};
