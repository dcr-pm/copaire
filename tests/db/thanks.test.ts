import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, asUserCommit, createUser, freshDatabase } from "./harness";

const ANA = "00000000-0000-4000-8000-0000000000a7";
const CAL = "00000000-0000-4000-8000-0000000000a8"; // the other parent
const BEN = "00000000-0000-4000-8000-0000000000a9"; // another family

describe("thank-yous for a claimed treat", () => {
  let db: PGlite;
  let family: string;
  let claim: string;

  beforeAll(async () => {
    db = await freshDatabase();
    for (const id of [ANA, CAL, BEN]) await createUser(db, id);
    family = await asUserCommit(db, ANA, async (q) => {
      const [{ id }] = await q<{ id: string }>("select public.create_family('Europe/London', 'Ana', array['Mia']) as id");
      for (let i = 0; i < 10; i++) {
        await q("insert into completion (family_id, category, done_by_member_id) values ($1, 'meal', private.my_member_id($1))", [id]);
      }
      return id;
    });
    await db.query("insert into member (family_id, user_id, display_name) values ($1, $2, 'Cal')", [family, CAL]);
    await asUserCommit(db, BEN, (q) => q("select public.create_family('Europe/London', 'Ben', array['Leo'])"));
    [{ id: claim }] = await asUserCommit(db, ANA, (q) =>
      q<{ id: string }>("insert into reward_claim (family_id, title, tier) values ($1, 'A lie-in', 'small') returning id", [family]),
    );
  }, 60_000);

  it("shows the other parent what was earned, without costs or jars", async () => {
    const rows = await asUser(db, CAL, (q) => q("select * from public.treats_to_thank($1)", [family]));
    expect(rows).toEqual([expect.objectContaining({ claim_id: claim, earned_by: "Ana", title: "A lie-in", thanked_at: null })]);
    expect(Object.keys(rows[0])).not.toContain("cost");
    // The claim itself stays private.
    expect(await asUser(db, CAL, (q) => q("select id from reward_claim"))).toHaveLength(0);
    // The parent who claimed it isn't asked to thank themselves.
    expect(await asUser(db, ANA, (q) => q("select * from public.treats_to_thank($1)", [family]))).toHaveLength(0);
  });

  it("lets the other parent say thanks with a gift, seen by both of them only", async () => {
    await asUserCommit(db, CAL, (q) =>
      q("insert into claim_thanks (family_id, claim_id, gift) values ($1, $2, $3)", [family, claim, "  I'll take the morning so you can sleep in "]),
    );
    const [mine] = await asUser(db, ANA, (q) => q<{ gift: string }>("select gift from claim_thanks"));
    expect(mine.gift).toBe("I'll take the morning so you can sleep in");
    const [row] = await asUser(db, CAL, (q) => q<{ thanked_at: string | null }>("select * from public.treats_to_thank($1)", [family]));
    expect(row.thanked_at).not.toBeNull();
    await asUser(db, BEN, async (q) => {
      expect(await q("select id from claim_thanks")).toHaveLength(0);
      expect(await q("select * from public.treats_to_thank($1)", [family])).toHaveLength(0);
    });
  });

  it("refuses thanks from yourself, a second time, or another family", async () => {
    await expect(
      asUser(db, ANA, (q) => q("insert into claim_thanks (family_id, claim_id) values ($1, $2)", [family, claim])),
    ).rejects.toThrow(/thank yourself/);
    await expect(
      asUser(db, CAL, (q) => q("insert into claim_thanks (family_id, claim_id) values ($1, $2)", [family, claim])),
    ).rejects.toThrow();
    await expect(
      asUser(db, BEN, (q) => q("insert into claim_thanks (family_id, claim_id) values ($1, $2)", [family, claim])),
    ).rejects.toThrow();
  });
});
