import type { CollectionName, Collections, Database, Settings } from "@/types";

export type Operation =
  | { [K in CollectionName]: { type: "put"; collection: K; record: Collections[K] } }[CollectionName]
  | { type: "delete"; collection: CollectionName; id: string }
  | { type: "settings"; settings: Settings };

/**
 * The seam between the interface and wherever records live.
 *
 * Today `MockDataSource` keeps them in this browser. To connect a backend,
 * implement these methods over HTTP and swap the instance in `services/client.ts`.
 * Nothing above the service layer needs to change.
 */
export interface DataSource {
  load(): Promise<Database>;
  /** Applies every operation or none of them. */
  commit(operations: Operation[]): Promise<void>;
  /** Discards all changes and returns the sample books. */
  reset(): Promise<Database>;
}

/** An expected failure whose message is safe to show to the user. */
export class ServiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ServiceError";
  }
}

export function applyOperations(db: Database, operations: Operation[]): Database {
  const next: Database = { ...db };
  for (const operation of operations) {
    if (operation.type === "settings") {
      next.settings = operation.settings;
      continue;
    }
    // The union ties each record to its collection; this helper keeps that link opaque.
    const table = next as unknown as Record<CollectionName, { id: string }[]>;
    const rows = table[operation.collection];
    if (operation.type === "delete") {
      table[operation.collection] = rows.filter((row) => row.id !== operation.id);
    } else {
      const index = rows.findIndex((row) => row.id === operation.record.id);
      table[operation.collection] =
        index === -1 ? [...rows, operation.record] : rows.map((row, i) => (i === index ? operation.record : row));
    }
  }
  return next;
}
