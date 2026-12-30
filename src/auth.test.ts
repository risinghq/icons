import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { serve, digest } from "./auth";

const origin = "https://icons.rising.sh";
const pages = { login: "Sign in<!--error-->", studio: "Private editor" };
async function fixture() {
  const db = new Database(":memory:");
  db.run("PRAGMA foreign_keys=ON");
  db.run(await Bun.file(import.meta.dir + "/schema.sql").text());
  db.run("INSERT INTO accounts VALUES (?,?)", ["test", await digest("known")]);
  const env = {
    ASSETS: { fetch: async () => Response.json({ sample: true }) },
    DB: {
      prepare: (sql: string) => ({
        bind: (...values: (string | number)[]) => ({
          first: async () => db.query(sql).get(...values),
          run: async () => db.run(sql, values),
        }),
      }),
    },
    LOGIN_LIMIT: { limit: async () => ({ success: true }) },
  };
  function visit(path: string, cookie = "", body?: string, source = origin) {
    const request = new Request(origin + path, {
      method: body === undefined ? "GET" : "POST",
      body,
      headers: {
        origin: source,
        cookie,
        "content-length": String(body?.length ?? 0),
        "content-type": "application/x-www-form-urlencoded",
      },
    });
    return serve(request, env, pages);
  }
  return { db, env, visit };
}

test("only signed-in visitors receive the editor and logout revokes a copied cookie", async () => {
  const { visit } = await fixture();
  expect((await visit("/")).headers.get("location")).toBe("/login");
  expect((await visit("/login")).status).toBe(200);
  expect((await visit("/studio.html")).status).toBe(404);
  const response = await visit("/login", "", "username=test&password=known");
  const session = response.headers.get("set-cookie")!;
  expect(session).toContain("Secure; HttpOnly; SameSite=Lax");
  const cookie = session.split(";")[0];
  for (const asset of ["/drawings/0.json", "/proofs/0.json"]) {
    expect((await visit(asset)).status).toBe(401);
    const responseData = await visit(asset, cookie);
    expect(await responseData.json()).toEqual({ sample: true });
    expect(responseData.headers.get("cache-control")).toContain("no-store");
  }
  const editor = await visit("/", cookie);
  expect(await editor.text()).toBe(pages.studio);
  expect(editor.headers.get("cache-control")).toContain("no-store");
  expect((await visit("/logout", cookie, "", "https://other.example")).status).toBe(403);
  expect((await visit("/logout", cookie, "")).status).toBe(303);
  expect((await visit("/", cookie)).status).toBe(303);
  expect((await visit("/drawings/0.json", cookie)).status).toBe(401);
  expect((await visit("/proofs/0.json", cookie)).status).toBe(401);
});

test("failed and throttled attempts cannot create a session", async () => {
  const { visit, env, db } = await fixture();
  expect((await visit("/login", "", "username=test&password=wrong")).status).toBe(401);
  env.LOGIN_LIMIT.limit = async () => ({ success: false });
  expect((await visit("/login", "", "username=test&password=known")).status).toBe(429);
  expect(db.query("SELECT * FROM sessions").all()).toHaveLength(0);
});

test("expired sessions and sessions for a replaced account lose access", async () => {
  const { visit, db } = await fixture();
  async function signIn() {
    const response = await visit("/login", "", "username=test&password=known");
    return response.headers.get("set-cookie")!.split(";")[0];
  }
  const session = await signIn();
  db.run("UPDATE sessions SET expires=0");
  expect((await visit("/", session)).status).toBe(303);
  const next = await signIn();
  db.run("INSERT OR REPLACE INTO accounts VALUES ('test','changed')");
  expect((await visit("/", next)).status).toBe(303);
});
