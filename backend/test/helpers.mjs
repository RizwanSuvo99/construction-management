import assert from "node:assert/strict";

export const API = process.env.API;
export const PASSWORD = "Test-password-1";
const EMAILS = { admin: "anwarul", manager: "mahbub", accountant: "shirin", supervisor: "razzak", viewer: "tahmina", blocked: "zahirul", farhana: "farhana" };
export const emailOf = (who) => `${EMAILS[who]}@nirmanledger.example`;

export async function request(method, path, { token, body, headers = {}, form } = {}) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: { ...(token && { authorization: `Bearer ${token}` }), ...(body !== undefined && { "content-type": "application/json" }), ...headers },
    body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
  const text = await response.text();
  let json;
  try {
    json = text ? JSON.parse(text) : undefined;
  } catch {
    json = undefined;
  }
  return { status: response.status, headers: response.headers, text, ...json };
}

const tokens = new Map();
export async function login(who, password = PASSWORD) {
  const result = await request("POST", "/auth/login", { body: { email: who.includes("@") ? who : emailOf(who), password } });
  assert.equal(result.status, 200, result.text);
  return result.data.accessToken;
}

/** A client signed in as one of the sample users. `ok` expects success and returns the data. */
export async function as(who) {
  if (!tokens.has(who)) tokens.set(who, login(who));
  return client(await tokens.get(who));
}
export function client(token) {
  const call = (method) => (path, body) => request(method, path, { token, body });
  const raw = { get: call("GET"), post: call("POST"), put: call("PUT"), patch: call("PATCH"), delete: call("DELETE") };
  const ok = Object.fromEntries(
    Object.entries(raw).map(([name, send]) => [
      name,
      async (path, body) => {
        const result = await send(path, body);
        assert.ok(result.status < 300, `${name.toUpperCase()} ${path} answered ${result.status}: ${result.text}`);
        return result.data;
      },
    ]),
  );
  const upload = (bytes, name = "photo.png") => {
    const form = new FormData();
    form.append("file", new Blob([bytes]), name);
    return request("POST", "/files", { token, form });
  };
  return { ...raw, ok, upload, token };
}

export function refused(result, status, pattern) {
  assert.equal(result.status, status, result.text);
  assert.ok(result.error?.message && result.error.key, "errors carry a message and its key");
  if (pattern) assert.match(result.error.message, pattern);
}

export const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
export const daysFrom = (iso, days) => new Date(Date.parse(iso) + days * 86_400_000).toISOString().slice(0, 10);
export const near = (actual, expected, label = "") => assert.ok(Math.abs(actual - expected) < 0.01, `${label} expected ${expected}, got ${actual}`);
export const sum = (rows, pick) => rows.reduce((total, row) => total + pick(row), 0);
export const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

export const bill = (extra = {}) => ({ projectId: "prj-cumilla", categoryId: "cat-labor", title: "Test bill", payeeType: "other", payeeName: "Someone", quantity: 2, unit: "Day", unitPrice: 500.25, date: today, imageIds: [], ...extra });
