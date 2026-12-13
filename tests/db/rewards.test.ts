import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, asUserCommit, createUser, freshDatabase } from "./harness";

const ANA = "00000000-0000-4000-8000-0000000000e1";
const CAL = "00000000-0000-4000-8000-0000000000e2"; // the other parent, same family
const BEN = "00000000-0000-4000-8000-0000000000e3"; // another family

describe("rewards are private and paid for in flowers", () => {
  let db: PGlite;
  let family: string;

  beforeAll(async () => {
    db = await freshDatabase();
    for (const id of [ANA, CAL, BEN]) await createUser(db, id);
    family = await asUserCommit(db, ANA, async (q) => {
      const [{ id }] = await q<{ id: string }>("select public.create_family('America/Toronto', 'Ana', array['Mia']) as id");
      // Twelve things done: enough for one small reward.
      for (let i = 0; i < 12; i++) {
        await q("insert into completion (family_id, category, done_by_member_id) values ($1, 'meal', private.my_member_id($1))", [id]);
      }
      return id;
    });
    await db.query("insert into member (family_id, user_id, display_name) values ($1, $2, 'Cal')", [family, CAL]);
    await asUserCommit(db, BEN, (q) => q("select public.create_family('America/Toronto', 'Ben', array['Leo'])"));
  }, 60_000);

  it("adds the starter rewards once, even after they are all removed", async () => {
    await asUserCommit(db, ANA, (q) => q("select public.seed_my_rewards()"));
    const first = await asUser(db, ANA, (q) => q("select title, tier from reward"));
    expect(first.length).toBe(9);
    expect(first).toContainEqual({ title: "A spa day", tier: "big" });
    await asUser(db, ANA, async (q) => {
      await q("delete from reward");
      await q("select public.seed_my_rewards()");
      expect(await q("select id from reward")).toHaveLength(0);
    });
  });

  it("keeps each parent's rewards and claims from the other parent and other families", async () => {
    await asUserCommit(db, ANA, (q) => q("insert into reward_claim (family_id, title, tier) values ($1, 'A foot massage', 'small')", [family]));
    for (const who of [CAL, BEN]) {
      await asUser(db, who, async (q) => {
        expect(await q("select id from reward")).toHaveLength(0);
        expect(await q("select id from reward_claim")).toHaveLength(0);
        expect(await q("delete from reward returning id")).toHaveLength(0);
      });
    }
  });

  it("sets the price on the server and refuses a claim the jar can't pay", async () => {
    const [claim] = await asUser(db, ANA, (q) => q<{ cost: number }>("select cost from reward_claim"));
    expect(claim.cost).toBe(10);
    // Two flowers left: not enough for another small reward, let alone the top prize.
    await expect(
      asUser(db, ANA, (q) => q("insert into reward_claim (family_id, title, tier) values ($1, 'A lie-in', 'small')", [family])),
    ).rejects.toThrow(/Not enough flowers/);
    await expect(
      asUser(db, ANA, (q) => q("insert into reward_claim (family_id, title, tier, cost) values ($1, 'Cheap', 'small', 1)", [family])),
    ).rejects.toThrow();
  });

  it("lets the other parent keep their own list", async () => {
    await asUser(db, CAL, async (q) => {
      await q("select public.seed_my_rewards()");
      expect(await q("select id from reward")).toHaveLength(9);
      await q("insert into reward (family_id, title, tier) values ($1, 'A round of golf', 'big')", [family]);
      expect(await q("select id from reward")).toHaveLength(10);
    });
  });

  it("never lets anyone outside the family add to it", async () => {
    await expect(
      asUser(db, BEN, (q) => q("insert into reward (family_id, title, tier) values ($1, 'Mine', 'small')", [family])),
    ).rejects.toThrow();
  });
});
