import { createSeedDatabase } from "@/data/seed";
import type { Database } from "@/types";
import { t } from "@/i18n";
import { applyOperations, type DataSource, type Operation, ServiceError } from "./data-source";

const PREFIX = "nirman-ledger:v1:";
const LATENCY_MS = 120;

const wait = () => new Promise((resolve) => setTimeout(resolve, LATENCY_MS));

/** Object URLs die with the page, so only data URLs are written to storage. */
function withoutSessionUrls(key: string, value: unknown) {
  return key === "url" && typeof value === "string" && value.startsWith("blob:") ? undefined : value;
}

const KEYS: (keyof Database)[] = [
  "projects",
  "categories",
  "expenses",
  "investments",
  "payments",
  "materials",
  "inventory",
  "suppliers",
  "employees",
  "attendance",
  "documents",
  "stages",
  "progress",
  "users",
  "roles",
  "activity",
  "settings",
];

/** Keeps records in localStorage, one key per collection. Single browser, no sync. */
export class MockDataSource implements DataSource {
  private db: Database | null = null;

  async load(): Promise<Database> {
    const stored = this.read();
    if (stored) {
      this.db = stored;
      return stored;
    }
    return this.reset();
  }

  async commit(operations: Operation[]): Promise<void> {
    await wait();
    // Re-read first: another tab may have written since this one loaded.
    const current = this.read() ?? this.db ?? createSeedDatabase();
    const next = applyOperations(current, operations);
    this.write(next, current);
    this.db = next;
  }

  async reset(): Promise<Database> {
    const seed = createSeedDatabase();
    this.write(seed);
    this.db = seed;
    return seed;
  }

  private read(): Database | null {
    try {
      const entries = KEYS.map((key) => [key, localStorage.getItem(PREFIX + key)] as const);
      if (entries.some(([, value]) => value === null)) return null;
      return Object.fromEntries(entries.map(([key, value]) => [key, JSON.parse(value as string)])) as Database;
    } catch {
      return null;
    }
  }

  private write(next: Database, previous?: Database) {
    const changed = KEYS.filter((key) => !previous || next[key] !== previous[key]);
    try {
      for (const key of changed) localStorage.setItem(PREFIX + key, JSON.stringify(next[key], withoutSessionUrls));
    } catch {
      if (previous) {
        for (const key of changed) {
          try {
            localStorage.setItem(PREFIX + key, JSON.stringify(previous[key], withoutSessionUrls));
          } catch {
            // The old value was smaller; if even that fails there is nothing left to restore.
          }
        }
        throw new ServiceError(t("Browser storage is full. Remove some uploaded files, or restore the sample data in Settings."));
      }
      // First run with storage blocked: carry on in memory for this visit.
    }
  }
}

