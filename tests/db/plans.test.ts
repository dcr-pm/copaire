import { createHash } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, asUserCommit, createUser, freshDatabase } from "./harness";

const ANA = "00000000-0000-4000-8000-0000000000f1";
const BEN = "00000000-0000-4000-8000-0000000000f2"; // another family
const DAN = "00000000-0000-4000-8000-0000000000f3"; // the other parent, no account yet
const EVE = "00000000-0000-4000-8000-0000000000f4"; // someone the link was forwarded to

const hash = (t: string) => createHash("sha256").update(t).digest("hex");
const VIEW_TOKEN = "view-token-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const JOIN_TOKEN = "join-token-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";

describe("plans and plan links", () => {
  let db: PGlite;
  let family: string;
  let plan: string;
  let sam: string;

  beforeAll(async () => {
    db = await freshDatabase();
    for (const id of [ANA, BEN, DAN, EVE]) await createUser(db, id);
    ({ family, plan, sam } = await asUserCommit(db, ANA, async (q) => {
      const [{ id }] = await q<{ id: string }>("select public.create_family('Europe/London', 'Ana', array['Mia']) as id");
      const [s] = await q<{ id: string }>("insert into member (family_id, display_name) values ($1, 'Sam') returning id", [id]);
      const [p] = await q<{ id: string }>(
        "insert into plan (family_id, kind, title, starts_on, ends_on) values ($1, 'holiday', 'Christmas', '2026-12-20', '2027-01-03') returning id",
        [id],
      );
      await q(
        `insert into item (family_id, category, title, child_ids, starts_at, responsible_member_id, created_by, plan_id)
         select $1, 'drop_off', 'Christmas handover to Sam', array[(select id from child where family_id = $1)],
                '2026-12-27T10:00:00Z', private.my_member_id($1), private.my_member_id($1), $2`,
        [id, p.id],
      );
      await q("insert into plan_link (family_id, plan_id, token_hash) values ($1, $2, $3)", [id, p.id, hash(VIEW_TOKEN)]);
      await q("insert into plan_link (family_id, plan_id, token_hash, allow_join, for_member_id) values ($1, $2, $3, true, $4)", [
        id,
        p.id,
        hash(JOIN_TOKEN),
        s.id,
      ]);
      return { family: id, plan: p.id, sam: s.id };
    }));
    await asUserCommit(db, BEN, (q) => q("select public.create_family('Europe/London', 'Ben', array['Leo'])"));
  }, 60_000);

  it("keeps plans and links inside the family", async () => {
    await asUser(db, BEN, async (q) => {
      expect(await q("select id from plan")).toHaveLength(0);
      expect(await q("select id from plan_link")).toHaveLength(0);
      expect(await q("delete from plan returning id")).toHaveLength(0);
    });
    // Another family can't hang an item on this family's plan.
    await expect(
      asUser(db, BEN, (q) =>
        q(
          `insert into item (family_id, category, starts_at, plan_id)
           values ((select family_id from member where user_id = $1), 'meal', now(), $2)`,
          [BEN, plan],
        ),
      ),
    ).rejects.toThrow();
    await expect(
      asUser(db, BEN, (q) => q("insert into plan_link (family_id, plan_id, token_hash) values ($1, $2, $3)", [family, plan, hash("x")])),
    ).rejects.toThrow();
  });

  it("shows one plan, with first names only, to anyone holding the link", async () => {
    await asUser(db, null, async (q) => {
      const [{ v }] = await q<{ v: Record<string, unknown> | null }>("select public.plan_link_view($1) as v", [VIEW_TOKEN]);
      expect(v?.title).toBe("Christmas");
      expect(v?.sender).toBe("Ana");
      expect(v?.allow_join).toBe(false);
      expect(v?.items).toEqual([
        expect.objectContaining({ title: "Christmas handover to Sam", who: "Ana", children: ["Mia"] }),
      ]);
      const [{ none }] = await q<{ none: unknown }>("select public.plan_link_view('not-a-token') as none");
      expect(none).toBeNull();
    });
    // The tables themselves stay closed to the public.
    await expect(asUser(db, null, (q) => q("select * from plan_link"))).rejects.toThrow();
    await expect(asUser(db, null, (q) => q("select * from item"))).rejects.toThrow();
  });

  it("records the other parent's answer, which parents can't rewrite", async () => {
    // Answered as the public would: no account.
    await db.exec("begin; set local role anon");
    await db.query("select public.plan_link_respond($1, 'change', 'Can we swap to the 28th?')", [VIEW_TOKEN]);
    await db.exec("commit");
    const [row] = await asUser(db, ANA, (q) =>
      q<{ response: string; response_note: string }>("select response, response_note from plan_link where token_hash = $1", [hash(VIEW_TOKEN)]),
    );
    expect(row).toEqual({ response: "change", response_note: "Can we swap to the 28th?" });
    await expect(
      asUser(db, ANA, (q) => q("update plan_link set response = 'looks_good' where token_hash = $1", [hash(VIEW_TOKEN)])),
    ).rejects.toThrow();
    await expect(
      asUser(db, ANA, (q) => q("update plan_link set expires_at = now() + interval '1 year'")),
    ).rejects.toThrow();
  });

  it("stops working once switched off", async () => {
    await asUser(db, ANA, async (q) => {
      await q("update plan_link set revoked_at = now() where token_hash = $1", [hash(VIEW_TOKEN)]);
      const [{ v }] = await q<{ v: unknown }>("select public.plan_link_view($1) as v", [VIEW_TOKEN]);
      expect(v).toBeNull();
    });
  });

  it("lets the other parent join once, as the parent named on the link", async () => {
    await expect(asUser(db, DAN, (q) => q("select public.join_family_by_plan($1, 'Sam')", [VIEW_TOKEN]))).rejects.toThrow(
      /Link not valid/,
    );
    await asUserCommit(db, DAN, (q) => q("select public.join_family_by_plan($1, 'Sam')", [JOIN_TOKEN]));
    const members = await db.query<{ id: string }>("select id from member where user_id = $1", [DAN]);
    expect(members.rows).toEqual([{ id: sam }]);
    await asUser(db, DAN, async (q) => {
      expect(await q("select id from item where plan_id = $1", [plan])).toHaveLength(1);
    });
    // A forwarded link can't be used a second time.
    await expect(asUser(db, EVE, (q) => q("select public.join_family_by_plan($1, 'Eve')", [JOIN_TOKEN]))).rejects.toThrow(
      /Link not valid/,
    );
  });
});
