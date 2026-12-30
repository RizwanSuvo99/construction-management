import assert from "node:assert/strict";
import { test } from "node:test";
import { API, as, client, emailOf, login, PASSWORD, refused, request } from "./helpers.mjs";

const cookiesOf = (response) => Object.fromEntries(response.headers.getSetCookie().map((line) => line.split(";")[0].split("=")));
const jar = (cookies) => Object.entries(cookies).map(([name, value]) => `${name}=${value}`).join("; ");
const signIn = (email, password = PASSWORD) => request("POST", "/auth/login", { body: { email, password } });

test("signing in sets httpOnly, same-site cookies that work", async () => {
  const result = await signIn(emailOf("admin").toUpperCase());
  assert.equal(result.status, 200);
  for (const line of result.headers.getSetCookie()) assert.match(line, /HttpOnly.*SameSite=Strict/i);
  const me = await request("GET", "/auth/me", { headers: { cookie: jar(cookiesOf(result)) } });
  assert.equal(me.data.email, emailOf("admin"));
  assert.ok(!me.text.includes("argon2") && !me.text.includes("passwordHash"));
});

test("wrong details, unknown people and blocked accounts are refused", async () => {
  const wrong = await signIn(emailOf("viewer"), "nope-nope-nope");
  const unknown = await signIn("nobody@example.com", "nope-nope-nope");
  refused(wrong, 401);
  assert.equal(wrong.error.message, unknown.error.message);
  refused(await signIn(emailOf("blocked")), 403, /switched off/);
  // Letters that only look the same after changing case never reach the account lookup.
  for (const email of ["tahm\u0130na@nirmanledger.example", "\u212Aamal@nirmanledger.example"]) refused(await signIn(email), 400);
  // % and _ are wildcards to the database but must not match anyone here.
  for (const email of ["%@nirmanledger.example", "tahmin_@nirmanledger.example"]) refused(await signIn(email), 401);
  refused(await request("POST", "/auth/login", { body: { email: "x", password: "" } }), 400);
});

test("every route except the public ones needs a session", async () => {
  const docs = await fetch(API.replace("/v1", "/docs-json")).then((response) => response.json());
  const open = ["/api/v1/health", "/api/v1/auth/login", "/api/v1/auth/refresh", "/api/v1/auth/logout", "/api/v1/auth/set-password", "/api/v1/auth/password-link"];
  let checked = 0;
  for (const [path, methods] of Object.entries(docs.paths)) {
    if (open.includes(path)) continue;
    for (const method of Object.keys(methods)) {
      const { status } = await request(method.toUpperCase(), path.replace("/api/v1", "").replace(/\{\w+\}/g, "x"));
      assert.equal(status, 401, `${method} ${path}`);
      checked++;
    }
  }
  assert.ok(checked > 70, `${checked} routes`);
  refused(await client("not.a.token").get("/workspace"), 401);
  const unsigned = `${Buffer.from('{"alg":"none"}').toString("base64url")}.${Buffer.from('{"sid":"x"}').toString("base64url")}.`;
  refused(await client(unsigned).get("/workspace"), 401);
});

test("refresh rotates the token, forgives a race and ends with sign out", async () => {
  const first = cookiesOf(await signIn(emailOf("manager")));
  const refresh = (cookies) => request("POST", "/auth/refresh", { headers: { cookie: jar(cookies) } });
  const second = await refresh(first);
  assert.equal(second.status, 200);
  const next = cookiesOf(second);
  assert.notEqual(next.nl_refresh, first.nl_refresh);
  const race = await refresh(first);
  assert.equal(race.status, 200);
  assert.equal(cookiesOf(race).nl_refresh, undefined);
  assert.equal((await request("POST", "/auth/logout", { headers: { cookie: jar(next) } })).status, 204);
  refused(await refresh(next), 401);
  refused(await request("GET", "/auth/me", { headers: { cookie: `nl_access=${next.nl_access}` } }), 401);
  refused(await request("POST", "/auth/refresh"), 401);
});

test("changing a password signs out other browsers", async () => {
  const here = client(await login("accountant"));
  const there = client(await login("accountant"));
  refused(await here.post("/auth/change-password", { currentPassword: "wrong-password", newPassword: "Another-one-22" }), 400, /current password/);
  refused(await here.post("/auth/change-password", { currentPassword: PASSWORD, newPassword: "short" }), 400);
  await here.ok.post("/auth/change-password", { currentPassword: PASSWORD, newPassword: "Another-one-22" });
  assert.equal((await here.get("/auth/me")).status, 200);
  refused(await there.get("/auth/me"), 401);
  refused(await signIn(emailOf("accountant")), 401);
  assert.equal((await signIn(emailOf("accountant"), "Another-one-22")).status, 200);
});

test("a new user sets a password once through the link", async () => {
  const admin = await as("admin");
  const { user, passwordLink } = await admin.ok.post("/users", { name: "Rima Das", email: "rima@example.com", phone: "01711-000001", roleId: "role-viewer", active: true, allProjects: true, projectIds: [] });
  assert.equal(user.hasPassword, false);
  refused(await signIn("rima@example.com"), 401);
  assert.deepEqual((await request("POST", "/auth/password-link", { body: { token: passwordLink.token } })).data, { name: "Rima Das", email: "rima@example.com" });
  refused(await request("POST", "/auth/set-password", { body: { token: passwordLink.token, password: "short" } }), 400);
  const set = await request("POST", "/auth/set-password", { body: { token: passwordLink.token, password: "Rima-password-1" } });
  assert.equal(set.status, 200);
  refused(await request("POST", "/auth/set-password", { body: { token: passwordLink.token, password: "Rima-password-2" } }), 400, /used or has expired/);
  assert.equal((await signIn("rima@example.com", "Rima-password-1")).status, 200);

  const old = await admin.ok.post(`/users/${user.id}/password-link`);
  const fresh = await admin.ok.post(`/users/${user.id}/password-link`);
  assert.equal((await request("POST", "/auth/password-link", { body: { token: old.token } })).status, 400);
  assert.equal((await request("POST", "/auth/password-link", { body: { token: fresh.token } })).status, 200);
});

test("switching an account off or deleting it stops it at once", async () => {
  const admin = await as("admin");
  const { user, passwordLink } = await admin.ok.post("/users", { name: "Temp", email: "temp@example.com", phone: "01711-000002", roleId: "role-viewer", active: true, allProjects: false, projectIds: ["prj-cumilla"] });
  const token = (await request("POST", "/auth/set-password", { body: { token: passwordLink.token, password: "Temp-password-1" } })).data.accessToken;
  assert.equal((await client(token).get("/workspace")).status, 200);
  const { id, hasPassword, ...details } = user;
  await admin.ok.put(`/users/${id}`, { ...details, active: false });
  refused(await client(token).get("/workspace"), 401);
  await admin.ok.put(`/users/${id}`, { ...details, active: true });
  const again = client(await login("temp@example.com", "Temp-password-1"));
  await admin.ok.delete(`/users/${id}`);
  refused(await again.get("/workspace"), 401);
  refused(await signIn("temp@example.com", "Temp-password-1"), 401);
  // The address can be used again once its owner is deleted.
  assert.equal((await admin.post("/users", { ...details })).status, 201);
});

test("viewing as someone else shows their access and changes nothing", async () => {
  const admin = client(await login("admin"));
  const viewer = await as("viewer");
  refused(await viewer.post("/auth/view-as", { userId: "usr-01" }), 403);
  refused(await admin.post("/auth/view-as", { userId: "usr-08" }), 400);
  await admin.ok.post("/auth/view-as", { userId: "usr-05" });
  const workspace = await admin.ok.get("/workspace");
  assert.equal(workspace.settings.currentUserId, "usr-05");
  assert.equal(workspace.session.viewer.id, "usr-01");
  assert.deepEqual(workspace.projects.map((row) => row.id), ["prj-cumilla"]);
  refused(await admin.get("/users"), 403);
  refused(await admin.post("/projects/prj-cumilla/progress", {}), 403, /viewing the app as/);
  refused(await admin.put("/auth/me", {}), 403);
  await admin.ok.post("/auth/view-as", {});
  assert.equal((await admin.ok.get("/workspace?only=users")).settings.currentUserId, "usr-01");
});

test("guessing passwords is slowed down, even with changing addresses", async () => {
  const codes = [];
  for (let index = 0; index < 12; index++) codes.push((await request("POST", "/auth/login", { headers: { "x-forwarded-for": `10.0.0.${index}` }, body: { email: "target@example.com", password: "guess-guess" } })).status);
  assert.deepEqual([...new Set(codes)], [401, 429]);
  assert.equal((await request("POST", "/auth/LOGIN/", { body: { email: " Target@example.com", password: "guess-guess" } })).status, 429);
});
