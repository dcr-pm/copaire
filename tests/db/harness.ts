import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

const root = join(__dirname, "..", "..");

/** A fresh in-process Postgres with the Supabase stub and every migration applied. */
export async function freshDatabase(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(readFileSync(join(__dirname, "supabase-stub.sql"), "utf8"));
  const dir = join(root, "supabase", "migrations");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(dir, file), "utf8"));
  }
  return db;
}

export async function createUser(db: PGlite, id: string): Promise<void> {
  await db.query("insert into auth.users (id) values ($1)", [id]);
}

/**
 * Run `fn` as a signed-in user, the way Supabase does it: role `authenticated`
 * with the user id in the JWT claims. Always rolled back.
 */
export async function asUser<T>(
  db: PGlite,
  userId: string | null,
  fn: (q: <R = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<R[]>) => Promise<T>,
): Promise<T> {
  await db.exec("begin");
  try {
    await db.exec(userId ? "set local role authenticated" : "set local role anon");
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [userId ?? ""]);
    return await fn(async <R,>(sql: string, params?: unknown[]) => (await db.query<R>(sql, params)).rows);
  } finally {
    await db.exec("rollback");
  }
}

/** Like asUser, but keeps the changes. */
export async function asUserCommit<T>(
  db: PGlite,
  userId: string,
  fn: (q: <R = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<R[]>) => Promise<T>,
): Promise<T> {
  await db.exec("begin");
  try {
    await db.exec("set local role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
    const result = await fn(async <R,>(sql: string, params?: unknown[]) => (await db.query<R>(sql, params)).rows);
    await db.exec("commit");
    return result;
  } catch (e) {
    await db.exec("rollback");
    throw e;
  }
}
