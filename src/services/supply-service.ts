import { sum } from "@/lib/books";
import { commit, getDb } from "@/store/database-store";
import type { InventoryTransaction, Material, Supplier } from "@/types";
import { ServiceError } from "./data-source";
import { t } from "@/i18n";
import { assertCan, findOrFail, logEntry, newId } from "./shared";

export type MaterialInput = Omit<Material, "id">;
export type SupplierInput = Omit<Supplier, "id">;
export type StockMovementInput = Pick<InventoryTransaction, "materialId" | "projectId" | "quantity" | "date" | "note"> & {
  type: "usage" | "adjustment";
};

export const stockOnHand = (materialId: string, projectId: string) =>
  Math.round(sum(getDb().inventory.filter((row) => row.materialId === materialId && row.projectId === projectId), (row) => row.quantity) * 100) / 100;

export const materialService = {
  async save(input: MaterialInput, id?: string): Promise<void> {
    assertCan("materials", id ? "edit" : "create");
    const record: Material = { ...input, id: id ?? newId("mat") };
    await commit([
      { type: "put", collection: "materials", record },
      logEntry({ action: id ? "updated" : "created", module: "materials", record: record.name, description: id ? "Edited a catalog material" : "Added a material to the catalog" }),
    ]);
  },

  async remove(id: string): Promise<void> {
    assertCan("materials", "delete");
    const { materials, inventory } = getDb();
    const record = findOrFail(materials, id, "material");
    if (inventory.some((row) => row.materialId === id)) throw new ServiceError(t("{0} has stock history, so it cannot be deleted.", record.name));
    await commit([
      { type: "delete", collection: "materials", id },
      logEntry({ action: "deleted", module: "materials", record: record.name, description: "Removed a material from the catalog" }),
    ]);
  },

  /** Usage is entered as a positive quantity; adjustments carry their own sign. */
  async move(input: StockMovementInput): Promise<void> {
    assertCan("materials", "create");
    const material = findOrFail(getDb().materials, input.materialId, "material");
    const quantity = input.type === "usage" ? -Math.abs(input.quantity) : input.quantity;
    const onHand = stockOnHand(input.materialId, input.projectId);
    if (onHand + quantity < -0.001) {
      throw new ServiceError(t("Only {0} {1} of {2} is in stock at this project.", onHand, material.unit.toLowerCase(), material.name));
    }
    await commit([
      { type: "put", collection: "inventory", record: { ...input, quantity, id: newId("stk") } },
      logEntry({
        action: "recorded",
        module: "materials",
        record: material.name,
        projectId: input.projectId,
        description: input.type === "usage" ? `Recorded use of ${Math.abs(quantity)} ${material.unit.toLowerCase()}` : `Adjusted stock by ${quantity} ${material.unit.toLowerCase()}`,
      }),
    ]);
  },

  async removeMovement(id: string): Promise<void> {
    assertCan("materials", "delete");
    const { inventory, materials } = getDb();
    const record = findOrFail(inventory, id, "stock movement");
    if (record.expenseId) throw new ServiceError(t("This purchase belongs to a bill. Edit or delete the bill instead."));
    if (record.quantity > 0 && stockOnHand(record.materialId, record.projectId) - record.quantity < -0.001) {
      throw new ServiceError(t("Later usage depends on this stock, so it cannot be removed."));
    }
    await commit([
      { type: "delete", collection: "inventory", id },
      logEntry({
        action: "deleted",
        module: "materials",
        record: materials.find((row) => row.id === record.materialId)?.name ?? "Material",
        projectId: record.projectId,
        description: `Deleted a stock ${record.type}`,
      }),
    ]);
  },
};

export const supplierService = {
  async save(input: SupplierInput, id?: string): Promise<Supplier> {
    assertCan("suppliers", id ? "edit" : "create");
    const record: Supplier = { ...input, id: id ?? newId("sup") };
    await commit([
      { type: "put", collection: "suppliers", record },
      logEntry({ action: id ? "updated" : "created", module: "suppliers", record: record.company, description: id ? "Edited supplier details" : "Added a supplier" }),
    ]);
    return record;
  },

  async remove(id: string): Promise<void> {
    assertCan("suppliers", "delete");
    const { suppliers, expenses } = getDb();
    const record = findOrFail(suppliers, id, "supplier");
    if (expenses.some((row) => row.supplierId === id)) throw new ServiceError(t("{0} has bills on record, so it cannot be deleted.", record.company));
    await commit([
      { type: "delete", collection: "suppliers", id },
      logEntry({ action: "deleted", module: "suppliers", record: record.company, description: "Deleted a supplier" }),
    ]);
  },
};
