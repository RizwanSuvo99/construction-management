import { t } from "@/i18n";
import { api, keepSessionFresh, ServiceError, whenSignedOut } from "@/services/api";
import type { CollectionName, Database } from "@/types";

/** The signed-in user's records, shared by every screen. The server decides what is in here; services change it there and then refresh. */
type State = { status: "loading" } | { status: "error"; message: string } | { status: "signed-out" } | { status: "ready"; db: Database };
export type Part = CollectionName | "capital";

const LOADING: State = { status: "loading" };
const STALE_AFTER = 60_000;
let state: State = LOADING;
let loading: Promise<void> | null = null;
let loadedAt = 0;
/** Goes up at sign-in, sign-out and when viewing as someone else, so a late answer for the previous person is dropped. */
let visit = 0;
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

export function signedOut() {
  visit += 1;
  loading = null;
  setState({ status: "signed-out" });
}
whenSignedOut(signedOut);

async function fetchAll() {
  const current = visit;
  const db = await api.get<Database>("/workspace");
  if (current !== visit) return;
  loadedAt = Date.now();
  setState({ status: "ready", db });
}

export function loadDatabase(): Promise<void> {
  const current = visit;
  loading ??= fetchAll()
    .then(() => keepSessionFresh())
    .catch((error: unknown) => {
      if (current !== visit) return;
      loading = null;
      if (state.status !== "signed-out") setState({ status: "error", message: error instanceof ServiceError ? error.message : "" });
    });
  return loading;
}

/** Forgets everything on screen and starts again, for a new session or a different person. */
export function restart(): Promise<void> {
  visit += 1;
  loading = null;
  setState(LOADING);
  return loadDatabase();
}

export function getDb(): Database {
  if (state.status !== "ready") throw new ServiceError(t("The records are still loading. Try again in a moment."));
  return state.db;
}

let queue: Promise<void> = Promise.resolve();

/**
 * Reads the named collections again after a change. One at a time, so an older
 * answer never replaces a newer one. The change itself is already saved, so a
 * failure here only means the screen catches up a little later.
 */
export function refresh(...parts: Part[]): Promise<void> {
  queue = queue.then(async () => {
    const current = visit;
    try {
      const fresh = await api.get<Database>("/workspace", { only: [...new Set<Part>([...parts, "activity"])].join(",") });
      if (current !== visit || state.status !== "ready") return;
      if (fresh.session.access !== state.db.session.access) await fetchAll();
      else setState({ status: "ready", db: { ...state.db, ...fresh } });
    } catch {
      loadedAt = 0;
    }
  });
  return queue;
}

/** Picks up what other people changed, when someone comes back to the page. */
export function catchUp() {
  if (state.status !== "ready" || document.visibilityState !== "visible") return;
  void keepSessionFresh();
  if (Date.now() - loadedAt < STALE_AFTER) return;
  loadedAt = Date.now();
  queue = queue.then(() => fetchAll().catch(() => undefined));
}

/** Shows a change to the user's own settings at once, before the server has answered. */
export function patchSettings(patch: Partial<Database["settings"]>) {
  if (state.status === "ready") setState({ status: "ready", db: { ...state.db, settings: { ...state.db.settings, ...patch } } });
}
