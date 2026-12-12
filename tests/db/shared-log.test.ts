import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, asUserCommit, createUser, freshDatabase } from "./harness";

const ANA = "00000000-0000-4000-8000-0000000000c1";
const CAL = "00000000-0000-4000-8000-0000000000c2";
const BEN = "00000000-0000-4000-8000-0000000000c3";

describe("the effort log is shared by both parents", () => {
  let db: PGlite;
  let family: string;
  let ana: string;
  let cal: string;
  let entry: string;

  beforeAll(async () => {
    db = await freshDatabase();
    for (const id of [ANA, CAL, BEN]) await createUser(db, id);
    ({ family, ana, entry } = await asUserCommit(db, ANA, async (q) => {
      const [{ id: family }] = await q<{ id: string }>(
        "select public.create_family('America/Toronto', 'Ana', array['Mia']) as id",
      );
      const [{ id: ana }] = await q<{ id: string }>("select id from member where user_id = auth.uid()");
      const [{ id: entry }] = await q<{ id: string }>(
        "insert into completion (family_id, category, done_by_member_id) values ($1, 'meal', $2) returning id",
        [family, ana],
      );
      return { family, ana, entry };
    }));
    // The other parent, signed in to the same family. Joining is not built yet, so add them directly.
    const res = await db.query<{ id: string }>(
      "insert into member (family_id, user_id, display_name) values ($1, $2, 'Cal') returning id",
      [family, CAL],
    );
    cal = res.rows[0].id;
    await asUserCommit(db, BEN, (q) => q("select public.create_family('America/Toronto', 'Ben', array['Leo'])"));
  }, 60_000);

  it("lets the other parent change an entry, and records who changed it", async () => {
    await asUser(db, CAL, async (q) => {
      const [row] = await q<{ note: string; done_by_member_id: string; edited_by_member_id: string; edited_at: Date }>(
        "update completion set note = 'Pasta' where id = $1 returning note, done_by_member_id, edited_by_member_id, edited_at",
        [entry],
      );
      expect(row.note).toBe("Pasta");
      expect(row.done_by_member_id).toBe(ana);
      expect(row.edited_by_member_id).toBe(cal);
      expect(row.edited_at).not.toBeNull();
    });
  });

  it("never lets anyone change who did it, or say who edited it", async () => {
    await expect(
      asUser(db, CAL, (q) => q("update completion set done_by_member_id = $2 where id = $1", [entry, cal])),
    ).rejects.toThrow();
    await expect(
      asUser(db, CAL, (q) => q("update completion set edited_by_member_id = $2 where id = $1", [entry, ana])),
    ).rejects.toThrow();
  });

  it("lets the other parent delete an entry", async () => {
    await asUser(db, CAL, async (q) => {
      expect(await q("delete from completion where id = $1 returning id", [entry])).toHaveLength(1);
    });
  });

  it("still keeps another family out", async () => {
    await asUser(db, BEN, async (q) => {
      expect(await q("update completion set note = 'x' where id = $1 returning id", [entry])).toEqual([]);
      expect(await q("delete from completion where id = $1 returning id", [entry])).toEqual([]);
    });
  });
});
