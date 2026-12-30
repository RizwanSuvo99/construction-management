import { refresh } from "@/store/database-store";
import type { Investment, Payment } from "@/types";
import { api } from "./api";

export type InvestmentInput = Omit<Investment, "id" | "number">;
export type PaymentInput = Omit<Payment, "id" | "number">;

export const financeService = {
  async saveInvestment({ document, ...input }: InvestmentInput, id?: string): Promise<void> {
    const body = { ...input, documentId: document?.id };
    await (id ? api.put(`/investments/${id}`, body) : api.post("/investments", body));
    await refresh("investments", "capital");
  },

  async removeInvestment(id: string): Promise<void> {
    await api.delete(`/investments/${id}`);
    await refresh("investments", "capital");
  },

  /** Records a full or partial payment against one bill. */
  async addPayment(input: PaymentInput): Promise<void> {
    await api.post("/payments", input);
    await refresh("payments");
  },

  async removePayment(id: string): Promise<void> {
    await api.delete(`/payments/${id}`);
    await refresh("payments");
  },
};
