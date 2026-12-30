import { t } from "@/i18n";
import { tWord } from "@/i18n/stored";

/** The only place that talks to the server. Services use it; screens use services. */

const BASE = "/api/v1";

/** An expected failure whose message is safe to show to the user. */
export class ServiceError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
    this.name = "ServiceError";
  }
}

interface ApiError {
  message: string;
  /** The English sentence with {0} for each value, so it can be translated. */
  key: string;
  args: (string | number)[];
}

type Query = Record<string, string | number | undefined>;

const withQuery = (path: string, query: Query = {}) => {
  const text = new URLSearchParams(Object.entries(query).flatMap(([key, value]) => (value === undefined || value === "" ? [] : [[key, String(value)]]))).toString();
  return text ? `${path}?${text}` : path;
};

async function toError(response: Response): Promise<ServiceError> {
  const error = await response.json().then(
    (body: { error?: ApiError }) => body.error,
    () => undefined,
  );
  if (error?.key) return new ServiceError(t(error.key, ...(error.args ?? []).map((value) => (typeof value === "string" ? tWord(value) : value))), response.status);
  return new ServiceError(t("The server could not be reached. Check that it is running, then try again."), response.status);
}

const send = async (path: string, init: RequestInit) => {
  try {
    return await fetch(BASE + path, init);
  } catch {
    throw new ServiceError(t("The server could not be reached. Check that it is running, then try again."));
  }
};

let renewing: Promise<boolean> | null = null;

// Shared by all tabs, and kept when a page is loaded again.
const RENEWED = "nirman-ledger:session-renewed";
const renewedAt = () => Number(localStorage.getItem(RENEWED)) || 0;
const noteRenewal = () => {
  try {
    localStorage.setItem(RENEWED, String(Date.now()));
  } catch {
    // Without storage the session is simply renewed more often.
  }
};

/** Swaps the short-lived sign-in cookie for a new one. Requests that fail together share one renewal. */
function renew(): Promise<boolean> {
  renewing ??= send("/auth/refresh", { method: "POST" })
    .then((response) => {
      if (response.ok) noteRenewal();
      else if (response.status !== 401) throw new ServiceError(t("The server could not be reached. Check that it is running, then try again."), response.status);
      return response.ok;
    })
    .finally(() => {
      renewing = null;
    });
  return renewing;
}

const RENEW_AFTER = 8 * 60_000;

/** Images are loaded by the browser itself, which cannot renew a session, so it is kept fresh while the app is in use. */
export async function keepSessionFresh() {
  if (Math.abs(Date.now() - renewedAt()) > RENEW_AFTER) await renew().catch(() => false);
}

let onSignedOut = () => {};
/** Called when the session has ended and cannot be renewed. */
export const whenSignedOut = (listener: () => void) => {
  onSignedOut = listener;
};

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  let response = await send(path, init);
  if (response.status === 401 && (await renew())) response = await send(path, init);
  if (response.ok) return response;
  const error = await toError(response);
  if (response.status === 401) onSignedOut();
  throw error;
}

async function json<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await request(path, { method, headers: body === undefined ? undefined : { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  return response.status === 204 ? (undefined as T) : ((await response.json()) as { data: T }).data;
}

export const api = {
  get: <T>(path: string, query?: Query) => json<T>("GET", withQuery(path, query)),
  post: <T = void>(path: string, body?: unknown) => json<T>("POST", path, body),
  put: <T = void>(path: string, body?: unknown) => json<T>("PUT", path, body),
  patch: <T = void>(path: string, body?: unknown) => json<T>("PATCH", path, body),
  delete: (path: string) => json<void>("DELETE", path),
  async upload<T>(path: string, file: Blob, name: string): Promise<T> {
    const body = new FormData();
    body.append("file", file, name);
    return ((await (await request(path, { method: "POST", body })).json()) as { data: T }).data;
  },
  /** Reads a file by the address the server gave for it. */
  blob: async (url: string) => (await request(url.slice(BASE.length))).blob(),
  /** For the sign-in pages, where 401 means wrong details rather than an ended session. */
  async open<T>(path: string, body?: unknown): Promise<T> {
    const response = await send(path, body === undefined ? {} : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (!response.ok) throw await toError(response);
    return response.status === 204 ? (undefined as T) : ((await response.json()) as { data: T }).data;
  },
};
