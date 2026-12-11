import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, asUserCommit, createUser, freshDatabase } from "./harness";

const ANA = "00000000-0000-4000-8000-0000000025a1";
const BEN = "00000000-0000-4000-8000-0000000025b1";

type Ids = {
  family: string;
  member: string;
  placeholder: string;
  child: string;
  expense: string;
  settlement: string;
  badge: string;
  care: string;
};

async function setUp(db: PGlite, user: string, name: string): Promise<Ids> {
  return asUserCommit(db, user, async (q) => {
    const [{ id: family }] = await q<{ id: string }>(
      "select public.create_family('America/Toronto', $1, array['Kid'], 'Other') as id",
      [name],
    );
    const [{ id: member }] = await q<{ id: string }>("select id from member where user_id = auth.uid()");
    const [{ id: placeholder }] = await q<{ id: string }>("select id from member where user_id is null");
    const [{ id: child }] = await q<{ id: string }>("select id from child");
    const [{ id: expense }] = await q<{ id: string }>(
      `insert into expense (family_id, amount_cents, category, child_ids, paid_by_member_id, spent_on, created_by)
       values ($1, 4500, 'activity', array[$2]::uuid[], $3, '2026-12-10', $3) returning id`,
      [family, child, member],
    );
    const [{ id: settlement }] = await q<{ id: string }>(
      `insert into settlement (family_id, amount_cents, from_member_id, to_member_id, settled_on, created_by)
       values ($1, 2250, $2, $3, '2026-12-10', $3) returning id`,
      [family, placeholder, member],
    );
    const [{ id: badge }] = await q<{ id: string }>(
      "insert into badge_award (family_id, member_id, badge_key) values ($1, $2, 'first_10') returning id",
      [family, member],
    );
    const [{ id: care }] = await q<{ id: string }>(
      "insert into care_session (family_id, member_id, child_ids) values ($1, $2, array[$3]::uuid[]) returning id",
      [family, member, child],
    );
    return { family, member, placeholder, child, expense, settlement, badge, care };
  });
}

describe("milestone 2.5: game settings, money, badges and care time", () => {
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

  it("gives new families the default game settings", async () => {
    await asUser(db, ANA, async (q) => {
      const [f] = await q("select weekly_goal, late_window_minutes, demerits_on, expense_split_percent, currency from family");
      expect(f).toEqual({ weekly_goal: 40, late_window_minutes: 10, demerits_on: true, expense_split_percent: 50, currency: "CAD" });
      const [m] = await q("select competition_opt_in from member where user_id = auth.uid()");
      expect(m).toEqual({ competition_opt_in: false });
    });
  });

  it("hides every new table from a parent in another family", async () => {
    await asUser(db, BEN, async (q) => {
      for (const [table, id] of [
        ["expense", ana.expense],
        ["settlement", ana.settlement],
        ["badge_award", ana.badge],
        ["care_session", ana.care],
      ] as const) {
        expect(await q(`select * from ${table} where id = $1`, [id]), table).toEqual([]);
      }
    });
  });

  it("blocks writing into another family", async () => {
    const attempts: [string, string, unknown[]][] = [
      [
        "expense",
        `insert into expense (family_id, amount_cents, category, paid_by_member_id, spent_on, created_by)
         values ($1, 100, 'food', $2, '2026-12-10', $2)`,
        [ana.family, ben.member],
      ],
      [
        "settlement",
        `insert into settlement (family_id, amount_cents, from_member_id, to_member_id, settled_on, created_by)
         values ($1, 100, $2, $3, '2026-12-10', $3)`,
        [ana.family, ana.placeholder, ben.member],
      ],
      [
        "badge_award",
        "insert into badge_award (family_id, member_id, badge_key) values ($1, $2, 'century')",
        [ana.family, ana.member],
      ],
      [
        "care_session",
        "insert into care_session (family_id, member_id) values ($1, $2)",
        [ana.family, ana.member],
      ],
    ];
    for (const [label, sql, params] of attempts) {
      await expect(asUser(db, BEN, (q) => q(sql, params)), label).rejects.toThrow();
    }
  });

  it("blocks changing or deleting another family's rows and settings", async () => {
    await asUser(db, BEN, async (q) => {
      expect(await q("update expense set amount_cents = 1 where id = $1 returning id", [ana.expense])).toEqual([]);
      expect(await q("delete from expense where id = $1 returning id", [ana.expense])).toEqual([]);
      expect(await q("delete from settlement where id = $1 returning id", [ana.settlement])).toEqual([]);
      expect(await q("update care_session set ended_at = now() where id = $1 returning id", [ana.care])).toEqual([]);
      expect(await q("delete from care_session where id = $1 returning id", [ana.care])).toEqual([]);
      expect(await q("update family set weekly_goal = 1 where id = $1 returning id", [ana.family])).toEqual([]);
      expect(await q("update member set competition_opt_in = true where id = $1 returning id", [ana.member])).toEqual([]);
    });
  });

  it("blocks pointing your own rows at another family's child or parent", async () => {
    await expect(
      asUser(db, BEN, (q) =>
        q(
          `insert into expense (family_id, amount_cents, category, child_ids, paid_by_member_id, spent_on, created_by)
           values ($1, 100, 'food', array[$2]::uuid[], $3, '2026-12-10', $3)`,
          [ben.family, ana.child, ben.member],
        ),
      ),
    ).rejects.toThrow(/same family/);
    await expect(
      asUser(db, BEN, (q) =>
        q(
          `insert into expense (family_id, amount_cents, category, paid_by_member_id, spent_on, created_by)
           values ($1, 100, 'food', $2, '2026-12-10', $3)`,
          [ben.family, ana.member, ben.member],
        ),
      ),
    ).rejects.toThrow(/same family/);
    await expect(
      asUser(db, BEN, (q) =>
        q(
          `insert into settlement (family_id, amount_cents, from_member_id, to_member_id, settled_on, created_by)
           values ($1, 100, $2, $3, '2026-12-10', $3)`,
          [ben.family, ana.member, ben.member],
        ),
      ),
    ).rejects.toThrow(/same family/);
    await expect(
      asUser(db, BEN, (q) => q("update family set expense_split_member_id = $1 where id = $2", [ana.member, ben.family])),
    ).rejects.toThrow(/same family/);
  });

  it("gives signed-out visitors nothing", async () => {
    for (const table of ["expense", "settlement", "badge_award", "care_session"]) {
      await expect(asUser(db, null, (q) => q(`select * from ${table}`)), table).rejects.toThrow(/permission denied/);
    }
  });

  it("lets each parent switch friendly competition only for themselves, never for a placeholder", async () => {
    await asUser(db, ANA, async (q) => {
      const [me] = await q<{ competition_opt_in: boolean; competition_since: Date | null }>(
        "update member set competition_opt_in = true where id = $1 returning competition_opt_in, competition_since",
        [ana.member],
      );
      expect(me.competition_opt_in).toBe(true);
      expect(me.competition_since).not.toBeNull();
      const [off] = await q<{ competition_since: Date | null }>(
        "update member set competition_opt_in = false where id = $1 returning competition_since",
        [ana.member],
      );
      expect(off.competition_since).toBeNull();
    });
    await expect(
      asUser(db, ANA, (q) => q("update member set competition_opt_in = true where id = $1", [ana.placeholder])),
    ).rejects.toThrow(/for yourself/);
    // Renaming the placeholder still works.
    await asUser(db, ANA, async (q) => {
      const [p] = await q<{ display_name: string }>(
        "update member set display_name = 'Sam' where id = $1 returning display_name",
        [ana.placeholder],
      );
      expect(p.display_name).toBe("Sam");
    });
  });

  it("only lets the person who logged an expense change it, and keeps its split", async () => {
    await asUser(db, ANA, async (q) => {
      await q("update family set expense_split_member_id = $1, expense_split_percent = 60 where id = $2", [
        ana.member,
        ana.family,
      ]);
      const [later] = await q<{ split_member_id: string; split_percent: number }>(
        `insert into expense (family_id, amount_cents, category, paid_by_member_id, spent_on, created_by, split_percent)
         values ($1, 1000, 'food', $2, '2026-12-11', $2, 40) returning split_member_id, split_percent`,
        [ana.family, ana.member],
      );
      // The split comes from the family's setting, not from what the app sends.
      expect(later).toEqual({ split_member_id: ana.member, split_percent: 60 });
      // The earlier expense keeps the split it was logged with.
      const [first] = await q<{ split_member_id: string | null; split_percent: number; edited_at: string | null }>(
        "update expense set description = 'Hockey' where id = $1 returning split_member_id, split_percent, edited_at",
        [ana.expense],
      );
      expect(first.split_member_id).toBeNull();
      expect(first.split_percent).toBe(50);
      expect(first.edited_at).not.toBeNull();
    });
  });

  it("keeps badges private to the parent who earned them and never earned twice", async () => {
    await expect(
      asUser(db, ANA, (q) =>
        q("insert into badge_award (family_id, member_id, badge_key) values ($1, $2, 'first_10')", [ana.family, ana.member]),
      ),
    ).rejects.toThrow(/duplicate|unique/);
    await expect(
      asUser(db, ANA, (q) =>
        q("insert into badge_award (family_id, member_id, badge_key) values ($1, $2, 'century')", [
          ana.family,
          ana.placeholder,
        ]),
      ),
    ).rejects.toThrow();
    await expect(
      asUser(db, ANA, (q) => q("delete from badge_award where id = $1", [ana.badge])),
    ).rejects.toThrow(/permission denied/);
  });

  it("uses server time for care sessions and allows one running timer per parent", async () => {
    await expect(
      asUser(db, ANA, (q) => q("insert into care_session (family_id, member_id) values ($1, $2)", [ana.family, ana.member])),
    ).rejects.toThrow(/duplicate|unique/);
    await asUser(db, ANA, async (q) => {
      const [row] = await q<{ ended_at: Date | null; started_at: Date }>(
        "update care_session set ended_at = '2001-01-01T00:00:00Z' where id = $1 returning started_at, ended_at",
        [ana.care],
      );
      expect(new Date(row.ended_at as Date).getUTCFullYear()).toBeGreaterThan(2001);
    });
  });
});
