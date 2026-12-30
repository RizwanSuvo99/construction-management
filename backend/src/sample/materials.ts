import type { Material } from "./types.js";

type Row = [id: string, name: string, category: string, unit: string, expenseCategory: string, reorder: number, notes?: string];

const ROWS: Row[] = [
  ["mat-rod", "Deformed bar 500W", "Rod", "Ton", "cat-rod", 2, "Mixed 10, 12, 16 and 20 mm bundles"],
  ["mat-cement", "Portland composite cement", "Cement", "Bag", "cat-cement", 100, "50 kg bags; use within 60 days"],
  ["mat-bricks", "First-class brick", "Bricks", "Piece", "cat-bricks", 3000],
  ["mat-sylhet-sand", "Sylhet sand, FM 2.5", "Sand", "Cft", "cat-sand", 500],
  ["mat-stone", "Stone chips 20 mm", "Stone", "Cft", "cat-stone", 500],
  ["mat-tiles", "Floor tiles 24 × 24 in", "Tiles", "Sq ft", "cat-tiles", 400],
  ["mat-paint", "Weather-coat exterior paint", "Paint", "Liter", "cat-paint", 40],
  ["mat-cable", "Copper cable 2.5 rm", "Electrical Materials", "Coil", "cat-electrical", 10],
  ["mat-pipe", "uPVC pipe 4 in", "Plumbing Materials", "Meter", "cat-plumbing", 60],
];

export const materials: Material[] = ROWS.map(
  ([id, name, category, unit, expenseCategoryId, reorderLevel, notes = ""]) => ({
    id,
    name,
    category,
    unit,
    expenseCategoryId,
    reorderLevel,
    notes,
  }),
);

/** Share of purchased stock already consumed on site. */
export const usage: Record<string, Record<string, number>> = {
  "prj-cumilla": { "mat-rod": 0.978, "mat-cement": 0.93, "mat-bricks": 0.96, "mat-sylhet-sand": 0.8, "mat-stone": 0.95, "mat-cable": 0.6, "mat-pipe": 0.55 },
  "prj-vatara": { "mat-rod": 0.74, "mat-cement": 0.965, "mat-stone": 0.82, "mat-sylhet-sand": 0.7 },
  "prj-gazipur": { "mat-rod": 0.95, "mat-cement": 0.9, "mat-bricks": 0.97, "mat-cable": 0.8 },
  "prj-sylhet": { "mat-rod": 0.6, "mat-cement": 0.7, "mat-stone": 0.93 },
  "prj-rajshahi": { "mat-rod": 1, "mat-cement": 1, "mat-bricks": 1, "mat-tiles": 0.97, "mat-paint": 0.95 },
  "prj-khulna": { "mat-rod": 0.7, "mat-cement": 0.8 },
  "prj-coxsbazar": { "mat-rod": 0.45, "mat-cement": 0.6, "mat-stone": 0.5 },
  "prj-rangpur": { "mat-rod": 0.92, "mat-cement": 0.88, "mat-bricks": 0.62 },
  "prj-barishal": { "mat-rod": 1, "mat-cement": 1, "mat-bricks": 0.98, "mat-tiles": 0.96, "mat-paint": 0.9 },
};
