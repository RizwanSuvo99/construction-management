import type { Database } from "@/types";
import { isBangla, t } from ".";

const named = <T extends { name: string }>(rows: T[]) => rows.map((row) => ({ ...row, name: t(row.name) }));
const described = <T extends { name: string; description: string }>(rows: T[]) => rows.map((row) => ({ ...row, name: t(row.name), description: t(row.description) }));

/**
 * Categories, stages, roles and stock materials come with the app, so their names
 * are translated for display. Stored records stay as they are; anything the user
 * named has no translation and is left alone.
 */
export function translateRecords(db: Database): Database {
  if (!isBangla) return db;
  return {
    ...db,
    categories: described(db.categories),
    roles: described(db.roles),
    stages: named(db.stages),
    materials: named(db.materials).map((row) => ({ ...row, notes: t(row.notes) })),
  };
}
