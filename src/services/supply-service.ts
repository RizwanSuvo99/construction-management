import { sum } from "@/lib/books";
import { getDb, refresh } from "@/store/database-store";
import type { InventoryTransaction, Material, Supplier } from "@/types";
import { api } from "./api";

export type MaterialInput = Omit<Material, "id">;
export type SupplierInput = Omit<Supplier, "id">;
export type StockMovementInput = Pick<InventoryTransaction, "materialId" | "projectId" | "quantity" | "date" | "note"> & {
  type: "usage" | "adjustment";
};

/** For the form hint. The server checks the level again when saving. */
export const stockOnHand = (materialId: string, projectId: string) =>
  Math.round(sum(getDb().inventory.filter((row) => row.materialId === materialId && row.projectId === projectId), (row) => row.quantity) * 1000) / 1000;

export const materialService = {
  async save(input: MaterialInput, id?: string): Promise<void> {
    await (id ? api.put(`/materials/${id}`, input) : api.post("/materials", input));
    await refresh("materials");
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/materials/${id}`);
    await refresh("materials");
  },

  /** Usage is entered as a positive quantity; adjustments carry their own sign. */
  async move(input: StockMovementInput): Promise<void> {
    await api.post("/stock/movements", input);
    await refresh("inventory");
  },

  async removeMovement(id: string): Promise<void> {
    await api.delete(`/stock/movements/${id}`);
    await refresh("inventory");
  },
};

export const supplierService = {
  async save(input: SupplierInput, id?: string): Promise<Supplier> {
    const supplier = await (id ? api.put<Supplier>(`/suppliers/${id}`, input) : api.post<Supplier>("/suppliers", input));
    await refresh("suppliers");
    return supplier;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/suppliers/${id}`);
    await refresh("suppliers");
  },
};
