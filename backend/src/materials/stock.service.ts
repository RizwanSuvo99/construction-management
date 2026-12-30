import { Injectable } from "@nestjs/common";
import { conflict } from "../common/app-error.js";
import { lock, type Tx } from "../prisma/prisma.service.js";

const EPSILON = 0.0005;

@Injectable()
export class StockService {
  /** Stops two people using the same last bags at once. Held until the transaction ends. */
  hold = (tx: Tx, projectId: string, materialId: string) => lock(tx, `stock:${projectId}:${materialId}`);

  async onHand(tx: Tx, projectId: string, materialId: string) {
    const { _sum } = await tx.stockMovement.aggregate({ where: { projectId, materialId }, _sum: { quantity: true } });
    return Number(_sum.quantity ?? 0);
  }

  /** Keeps the stock purchase in step with the bill that paid for it, and refuses to go below what was already used. */
  async syncBill(tx: Tx, bill: { id: string; projectId: string; materialId: string | null; quantity: number; unitPrice: number; date: Date; title: string } | null, expenseId: string) {
    const existing = await tx.stockMovement.findUnique({ where: { expenseId }, include: { material: true } });
    const places = [existing, bill?.materialId ? { projectId: bill.projectId, materialId: bill.materialId } : null].filter((place) => place !== null);
    // Always locked in the same order, so two bills can never wait for each other.
    for (const key of [...new Set(places.map((place) => `${place.projectId}\n${place.materialId}`))].sort()) await this.hold(tx, ...(key.split("\n") as [string, string]));

    if (bill?.materialId) {
      const data = { materialId: bill.materialId, projectId: bill.projectId, quantity: bill.quantity, unitPrice: bill.unitPrice, date: bill.date, note: bill.title };
      await tx.stockMovement.upsert({ where: { expenseId }, create: { ...data, type: "purchase", expenseId }, update: data });
    } else if (existing) {
      await tx.stockMovement.delete({ where: { expenseId } });
    }
    if (existing && (await this.onHand(tx, existing.projectId, existing.materialId)) < -EPSILON) {
      throw conflict("Some of this {0} has already been used on site. Correct the stock usage first.", existing.material.name);
    }
  }

  isShort = (level: number) => level < -EPSILON;
}
