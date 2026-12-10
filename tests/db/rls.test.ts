import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, asUserCommit, createUser, freshDatabase } from "./harness";

const ANA = "00000000-0000-4000-8000-00000000000a";
const BEN = "00000000-0000-4000-8000-00000000000b";

type Ids = { family: string; member: string; child: string; placeholder: string; item: string; completion: string };

async function setUpFamily(db: PGlite, user: string, name: string, kid: string): Promise<Ids> {
  return asUserCommit(db, user, async (q) => {
    const [{ id: family }] = await q<{ id: string }>(
      "select public.create_family('America/Toronto', $1, array[$2], 'Other parent') as id",
      [name, kid],
    );
    const [{ id: member }] = await q<{ id: string }>("select id from member where user_id = auth.uid()");
    const [{ id: placeholder }] = await q<{ id: string }>("select id from member where user_id is null");
    const [{ id: child }] = await q<{ id: string }>("select id from child");
    const [{ id: item }] = await q<{ id: string }>(
      `insert into item (family_id, category, child_ids, starts_at, responsible_member_id, created_by)
       values ($1, 'pick_up', array[$2]::uuid[], now(), $3, $3) returning id`,
      [family, child, member],
    );
    const [{ id: completion }] = await q<{ id: string }>(
      `insert into completion (family_id, item_id, category, child_ids, done_by_member_id)
       values ($1, $2, 'pick_up', array[$3]::uuid[], $4) returning id`,
      [family, item, child, member],
    );
    return { family, member, child, placeholder, item, completion };
  });
}

describe("row-level security", () => {
  let db: PGlite;
  let ana: Ids;
  let ben: Ids;

  beforeAll(async () => {
    db = await freshDatabase();
    await createUser(db, ANA);
    await createUser(db, BEN);
    ana = await setUpFamily(db, ANA, "Ana", "Mia");
    ben = await setUpFamily(db, BEN, "Ben", "Leo");
  }, 60_000);

  it("lets a parent see their own family's rows", async () => {
    await asUser(db, ANA, async (q) => {
      expect(await q("select id from family")).toEqual([{ id: ana.family }]);
      expect((await q("select id from member")).length).toBe(2);
      expect(await q("select name from child")).toEqual([{ name: "Mia" }]);
      expect((await q("select id from item")).length).toBe(1);
      expect((await q("select id from completion")).length).toBe(1);
    });
  });

  it("hides every table from a parent in another family", async () => {
    await asUser(db, BEN, async (q) => {
      for (const [table, id] of [
        ["family", ana.family],
        ["member", ana.member],
        ["child", ana.child],
        ["item", ana.item],
        ["completion", ana.completion],
      ] as const) {
        expect(await q(`select * from ${table} where id = $1`, [id]), table).toEqual([]);
      }
    });
  });

  it("blocks writing into another family", async () => {
    const attempts: [string, string, unknown[]][] = [
      ["child", "insert into child (family_id, name) values ($1, 'Sneaky')", [ana.family]],
      ["placeholder", "insert into member (family_id, display_name) values ($1, 'Sneaky')", [ana.family]],
      [
        "item",
        "insert into item (family_id, category, starts_at, created_by) values ($1, 'meal', now(), $2)",
        [ana.family, ben.member],
      ],
      [
        "completion",
        "insert into completion (family_id, category, done_by_member_id) values ($1, 'meal', $2)",
        [ana.family, ben.member],
      ],
    ];
    for (const [label, sql, params] of attempts) {
      await expect(asUser(db, BEN, (q) => q(sql, params)), label).rejects.toThrow();
    }
  });

  it("blocks changing or deleting another family's rows", async () => {
    await asUser(db, BEN, async (q) => {
      expect(await q("update child set name = 'Changed' where id = $1 returning id", [ana.child])).toEqual([]);
      expect(await q("update item set note = 'Changed' where id = $1 returning id", [ana.item])).toEqual([]);
      expect(await q("update family set time_zone = 'UTC' where id = $1 returning id", [ana.family])).toEqual([]);
      expect(await q("delete from item where id = $1 returning id", [ana.item])).toEqual([]);
      expect(await q("delete from completion where id = $1 returning id", [ana.completion])).toEqual([]);
      expect(await q("delete from child where id = $1 returning id", [ana.child])).toEqual([]);
    });
    await asUser(db, ANA, async (q) => {
      expect(await q("select name from child")).toEqual([{ name: "Mia" }]);
    });
  });

  it("blocks pointing your own rows at another family's child or parent", async () => {
    await expect(
      asUser(db, BEN, (q) =>
        q(
          "insert into item (family_id, category, child_ids, starts_at, created_by) values ($1, 'meal', array[$2]::uuid[], now(), $3)",
          [ben.family, ana.child, ben.member],
        ),
      ),
    ).rejects.toThrow(/same family/);
    await expect(
      asUser(db, BEN, (q) =>
        q("update item set responsible_member_id = $1 where id = $2", [ana.member, ben.item]),
      ),
    ).rejects.toThrow(/same family/);
  });

  it("gives signed-out visitors nothing", async () => {
    for (const table of ["family", "member", "child", "item", "completion"]) {
      await expect(asUser(db, null, (q) => q(`select * from ${table}`)), table).rejects.toThrow(/permission denied/);
    }
  });

  it("stops a parent from recording a completion in someone else's name", async () => {
    await expect(
      asUser(db, ANA, (q) =>
        q("insert into completion (family_id, category, done_by_member_id) values ($1, 'meal', $2)", [
          ana.family,
          ana.placeholder,
        ]),
      ),
    ).rejects.toThrow();
  });

  it("uses server time for completions, whatever the device sends", async () => {
    await asUser(db, ANA, async (q) => {
      const [row] = await q<{ done_at: Date; created_at: Date }>(
        `insert into completion (family_id, category, done_by_member_id, done_at)
         values ($1, 'meal', $2, '2001-01-01T00:00:00Z') returning done_at`,
        [ana.family, ana.member],
      );
      expect(new Date(row.done_at).getUTCFullYear()).toBeGreaterThan(2001);
      const [updated] = await q<{ done_at: Date }>(
        "update completion set note = 'later' where id = $1 returning done_at, edited_at",
        [ana.completion],
      );
      expect(updated).toBeDefined();
    });
  });

  it("only allows one family per account", async () => {
    await expect(
      asUser(db, ANA, (q) => q("select public.create_family('UTC', 'Ana', array['Mia'])")),
    ).rejects.toThrow(/already belong/);
  });
});
