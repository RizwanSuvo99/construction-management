import { refresh } from "@/store/database-store";
import type { Expense, ExpenseCategory, PaymentMethod } from "@/types";
import { api } from "./api";

export type ExpenseInput = Omit<Expense, "id" | "number" | "amount">;
export type CategoryInput = Omit<ExpenseCategory, "id">;

export interface FirstPayment {
  amount: number;
  method: PaymentMethod;
  reference: string;
}

/** Bill total for the form preview. Counted in whole thousandths and paisa, so it always equals the server's. */
export const billTotal = (quantity: number, unitPrice: number) => Math.round((Math.round(quantity * 1000) * Math.round(unitPrice * 100)) / 1000) / 100;

const toBody = ({ voucher, images, ...rest }: ExpenseInput) => ({ ...rest, voucherId: voucher?.id, imageIds: images.map((file) => file.id) });

export const expenseService = {
  async create(input: ExpenseInput, firstPayment?: FirstPayment): Promise<Expense> {
    const expense = await api.post<Expense>("/expenses", { ...toBody(input), firstPayment });
    await refresh("expenses", "payments", "inventory");
    return expense;
  },

  async update(id: string, input: ExpenseInput): Promise<Expense> {
    const expense = await api.put<Expense>(`/expenses/${id}`, toBody(input));
    await refresh("expenses", "inventory");
    return expense;
  },

  /** Removes the bill with its payments and the stock it brought in. */
  async remove(id: string): Promise<void> {
    await api.delete(`/expenses/${id}`);
    await refresh("expenses", "payments", "inventory", "documents");
  },
};

export const categoryService = {
  async save(input: CategoryInput, id?: string): Promise<void> {
    await (id ? api.put(`/categories/${id}`, input) : api.post("/categories", input));
    await refresh("categories");
  },

  async setActive(id: string, active: boolean): Promise<void> {
    await api.patch(`/categories/${id}/active`, { active });
    await refresh("categories");
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/categories/${id}`);
    await refresh("categories");
  },
};
