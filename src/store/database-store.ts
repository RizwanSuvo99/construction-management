import type { Database } from "@/types";
import { dataSource } from "@/services/client";
import { applyOperations, type Operation, ServiceError } from "@/services/data-source";

/** In-memory copy of the records, shared by every screen. Services write; React subscribes. */
type State = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; db: Database };

const LOADING: State = { status: "loading" };
let state: State = LOADING;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function setState(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
}

export const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const getState = () => state;
export const getServerState = () => LOADING;

export function loadDatabase(): Promise<void> {
  loading ??= dataSource
    .load()
    .then((db) => setState({ status: "ready", db }))
    .catch(() => {
      loading = null;
      setState({ status: "error", message: "The records could not be loaded." });
    });
  return loading;
}

export function getDb(): Database {
  if (state.status !== "ready") throw new ServiceError("The records are still loading. Try again in a moment.");
  return state.db;
}

export async function commit(operations: Operation[]): Promise<void> {
  await dataSource.commit(operations);
  setState({ status: "ready", db: applyOperations(getDb(), operations) });
}

export async function resetDatabase(): Promise<void> {
  setState({ status: "ready", db: await dataSource.reset() });
}
