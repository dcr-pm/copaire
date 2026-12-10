import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, asUserCommit, createUser, freshDatabase } from "./harness";

const ANA = "00000000-0000-4000-8000-0000000000a1";
const BEN = "00000000-0000-4000-8000-0000000000b1";

type Ids = { family: string; member: string; child: string; series: string };

async function setUp(db: PGlite, user: string, name: string): Promise<Ids> {
  return asUserCommit(db, user, async (q) => {
    const [{ id: family }] = await q<{ id: string }>(
      "select public.create_family('America/Toronto', $1, array['Kid']) as id",
      [name],
    );
    const [{ id: member }] = await q<{ id: string }>("select id from member where user_id = auth.uid()");
    const [{ id: child }] = await q<{ id: string }>("select id from child");
    const [{ id: series }] = await q<{ id: string }>(
      `insert into item (family_id, category, child_ids, starts_at, recurrence_rule, created_by)
       values ($1, 'pick_up', array[$2]::uuid[], '2026-12-07T20:30:00Z', 'FREQ=WEEKLY;BYDAY=MO,WE', $3) returning id`,
      [family, child, member],
    );
    return { family, member, child, series };
  });
}

describe("milestone 2: repeating items", () => {
  let db: PGlite;
  let ana: Ids;
  let ben: Ids;

  beforeAll(async () => {
    db = await freshDatabase();
    await createUser(db, ANA);
    await createUser(db, BEN);
    ana = await setUp(db, ANA, "Ana");
    ben = await setUp(db, BEN, "Ben");
  }, 60_000);

  const occurrence = (ids: Ids, seriesId: string, date: string) =>
    `insert into item (family_id, category, starts_at, series_id, occurrence_date, created_by)
     values ('${ids.family}', 'pick_up', '${date}T20:30:00Z', '${seriesId}', '${date}', '${ids.member}') returning id`;

  it("stores an occurrence of your own series once per date", async () => {
    await asUser(db, ANA, async (q) => {
      await q(occurrence(ana, ana.series, "2026-12-09"));
      await expect(q(occurrence(ana, ana.series, "2026-12-09"))).rejects.toThrow(/duplicate|unique/);
    });
  });

  it("blocks pointing an occurrence at another family's series", async () => {
    await expect(asUser(db, BEN, (q) => q(occurrence(ben, ana.series, "2026-12-09")))).rejects.toThrow(/same family/);
    await expect(
      asUser(db, BEN, async (q) => {
        const [{ id }] = await q<{ id: string }>(occurrence(ben, ben.series, "2026-12-14"));
        await q("update item set series_id = $1 where id = $2", [ana.series, id]);
      }),
    ).rejects.toThrow(/same family/);
  });

  it("hides another family's series and stops them changing it", async () => {
    await asUser(db, BEN, async (q) => {
      expect(await q("select id from item where id = $1", [ana.series])).toEqual([]);
      expect(await q("update item set status = 'skipped' where id = $1 returning id", [ana.series])).toEqual([]);
      expect(await q("update item set recurrence_rule = null where id = $1 returning id", [ana.series])).toEqual([]);
    });
  });

  it("only accepts weekly rules the app writes, and well-formed occurrences", async () => {
    await asUser(db, ANA, async (q) => {
      await expect(q("update item set recurrence_rule = 'FREQ=DAILY' where id = $1", [ana.series])).rejects.toThrow(/format/);
      await expect(q("update item set status = 'gone' where id = $1", [ana.series])).rejects.toThrow();
    });
    await expect(
      asUser(db, ANA, (q) =>
        q(
          `insert into item (family_id, category, starts_at, series_id, created_by)
           values ($1, 'meal', now(), $2, $3)`,
          [ana.family, ana.series, ana.member],
        ),
      ),
    ).rejects.toThrow(/occurrence_shape/);
  });

  it("does not mark a log entry edited when its planned item is removed", async () => {
    await asUser(db, ANA, async (q) => {
      const [{ id: item }] = await q<{ id: string }>(
        `insert into item (family_id, category, starts_at, created_by) values ($1, 'meal', now(), $2) returning id`,
        [ana.family, ana.member],
      );
      const [{ id: done }] = await q<{ id: string }>(
        `insert into completion (family_id, item_id, category, done_by_member_id) values ($1, $2, 'meal', $3) returning id`,
        [ana.family, item, ana.member],
      );
      await q("delete from item where id = $1", [item]);
      const [row] = await q<{ item_id: string | null; edited_at: string | null }>(
        "select item_id, edited_at from completion where id = $1",
        [done],
      );
      expect(row).toEqual({ item_id: null, edited_at: null });
      const [edited] = await q<{ edited_at: string | null }>(
        "update completion set note = 'Forgot the hat' where id = $1 returning edited_at",
        [done],
      );
      expect(edited.edited_at).not.toBeNull();
    });
  });
});
